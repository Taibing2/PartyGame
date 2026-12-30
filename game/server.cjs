'use strict';
const {gzipSync}=require('node:zlib');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto'),{promisify}=require('node:util');
const {DatabaseSync}=require('node:sqlite');
const {js,css,local,rules}=require('./shared.cjs');
const room=require('./room.cjs'),{check}=room;
const secret=()=>crypto.randomBytes(32).toString('hex');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const hash=(pass,salt)=>promisify(crypto.scrypt)(pass,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
const DAY=86400000,MAX=384*1024;
async function body(req){
  check(req.headers['content-type']?.split(';')[0]==='application/json','只接受 JSON');
  check(!(+req.headers['content-length']>MAX),'内容过大');
  const parts=[];let n=0;
  for await(const chunk of req){n+=chunk.length;check(n<=MAX,'内容过大');parts.push(chunk)}
  let value;
  try{value=JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{}
  check(value&&value.constructor===Object,'请求格式有误');return value
}
function make({file=':memory:',now=Date.now,origin='',invite='',test=false,preview=false}={}){
  if(file!==':memory:')fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT UNIQUE,nick TEXT,salt TEXT,pw BLOB);
    CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY,uid TEXT,until INTEGER);
    CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,data TEXT,updated INTEGER);`);
  const stmt=s=>db.prepare(s);
  const auth=stmt('SELECT id,name,nick FROM users JOIN sessions ON uid=users.id WHERE sid=? AND until>?');
  const update=stmt('INSERT INTO rooms VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data,updated=excluded.updated');
  // 一次性开局凭证只在当前进程中有效。任何成员、房主、游戏或阶段变化都会使它过期。
  const ready=new WeakMap();
  const authWaiters=[];
  let runningHashes=0;
  async function queuedHash(pass,salt){
    if(runningHashes<2)runningHashes++;
    else await new Promise(resolve=>authWaiters.push(resolve));
    try{return await hash(pass,salt)}
    finally{const next=authWaiters.shift();if(next)next();else runningHashes--}
  }
  const absent=(r,t)=>r.people.flatMap((p,i)=>!p.bot&&(!seen.has(p.id)||t-seen.get(p.id)>25000)?[i]:[]);
  const dirty=new Map(),rooms=new Map(),members=new Map(),streams=new Set(),seen=new Map(),limits=new Map();
  // 同一主机的端口共享 Cookie。隔离并行的局域网试玩，避免覆盖原账号登录。
  const secure=origin.startsWith('https://'),cookie=secure?'__Host-taitouwan':preview&&!origin?'taitouwan-preview':'taitouwan';
  const assets=new Map([['/',['text/html',local('index.html')]],['/app.js',['text/javascript',js]],['/app.css',['text/css',css+'\n'+local('style.css')]]]);
  const packed=new Map([...assets].map(([p,[,content]])=>[p,gzipSync(content)]));
  const receipts=new WeakMap();
  // 只推公开画布的变化；碰到未收到的版本，客户端自动拉整张画。
  function penUpdate(r,previous){
    const lines=r.g.lines;
    let offset=0;
    while(offset<previous.length&&offset<lines.length&&JSON.stringify(previous[offset])===JSON.stringify(lines[offset]))offset++;
    const tail=lines.slice(offset);
    const a=previous[offset],b=tail[0];
    let keep=0;
    if(a&&b&&a.c===b.c&&a.w===b.w){
      while(keep<a.p.length&&keep<b.p.length&&a.p[keep][0]===b.p[keep][0]&&a.p[keep][1]===b.p[keep][1])keep++;
      if(keep)tail[0]={...b,p:b.p.slice(keep)}
    }
    return 'event: pen\ndata: '+JSON.stringify({phase:r.phase,v:r.version,offset,keep,tail})+'\n\n'
  }
  function limiter(key,max,ms){
    if(test)return;
    const t=now();let item=limits.get(key);
    if(!item&&limits.size>=8192){
      for(const [k,v] of limits)if(v.until<=t)limits.delete(k);
      check(limits.size<8192,'稍后再试')
    }
    if(!item||item.until<=t){item={until:t+ms,n:0};limits.set(key,item)}
    check(++item.n<=max,'操作太快，请稍等再试')
  }
  // 草稿与画笔在内存中实时可见，每房合并写盘。换页、交卷、开题凭证立即持久化。
  function persist(r,t){
    update.run(r.code,JSON.stringify(r),t);dirty.delete(r.code)
  }
  function save(r,t=now(),quiet=false,merge=false,previous=null){
    if(!quiet){ready.delete(r);r.version=(r.version||0)+1}
    if(merge){if(!dirty.has(r.code))dirty.set(r.code,t)}
    else persist(r,t);
    rooms.set(r.code,r);
    if(quiet)return;
    const packet=previous?penUpdate(r,previous):'data: '+r.version+'\n\n';
    for(const stream of streams)if(stream.code===r.code&&members.get(stream.uid)===r.code&&!stream.res.writableNeedDrain)
      stream.res.write(packet)
  }
  function attach(r){for(const p of r.people)if(!p.bot)members.set(p.id,r.code)}
  for(const row of stmt('SELECT * FROM rooms WHERE updated>?').all(now()-DAY*2)){
    try{
      const r=room.restore(JSON.parse(row.data));attach(r);rooms.set(r.code,r)
    }catch{console.error('无法恢复房间，保留记录以便检查',row.code)}
  }
  function sweep(){
    const t=now();
    stmt('DELETE FROM sessions WHERE until<=?').run(t);
    // 免密码身份只由会话认领。清理过期身份，不触碰已注册的账号。
    stmt("DELETE FROM users WHERE name GLOB '@seat-*' AND pw IS NULL AND NOT EXISTS (SELECT 1 FROM sessions WHERE sessions.uid=users.id)").run();
    for(const [k,v]of limits)if(v.until<t)limits.delete(k);
    for(const [k,v]of seen)if(v<t-DAY)seen.delete(k);
    for(const {code} of stmt('SELECT code FROM rooms WHERE updated<?').all(t-DAY*2)){
      const r=rooms.get(code);
      if(r?.people.some(p=>seen.get(p.id)>t-60000)){save(r,t,true);continue}
      rooms.delete(code);dirty.delete(code);
      for(const p of r?.people||[])members.delete(p.id);
      stmt('DELETE FROM rooms WHERE code=?').run(code)
    }
  }
  sweep();
  function pulse(){
    const t=now();
    for(const r of rooms.values())if(r.g&&(r.end||r.stage==='paint')){
      try{
        const phase=r.phase,g=r.g;
        const prior=r.stage==='paint'&&r.people[g.artist].bot?g.lines:null;
        const hint=g.lastHint,wins=g.won?.filter(Boolean).length;
        if(room.tick(r,t)){
          const onlyInk=prior&&phase===r.phase&&hint===g.lastHint&&wins===g.won.filter(Boolean).length;
          save(r,t,false,phase===r.phase,onlyInk?prior:null)
        }
      }catch(e){console.error('房间推进失败',r.code,e.message)}
    }
    for(const [code,since] of dirty)if(t-since>=400&&rooms.has(code))persist(rooms.get(code),t)
  }
  function snapshot(user,res,t,reply,version){
    const code=members.get(user.id),r=rooms.get(code);
    const quick=user.name.startsWith('@seat-');
    const me={nick:user.nick,name:quick?'':user.name,quick};
    if(!r)return res({me,room:null,reply});
    const canTake=r.host!==user.id&&t-(seen.get(r.host)??boot)>45000;
    const missing=['lobby','result'].includes(r.stage)?absent(r,t):[];
    const v=code+'.'+r.version+(missing.length?'.'+missing.join('-'):'');
    if(version===v)return res({same:true,canTake,at:t});
    const i=r.people.findIndex(p=>p.id===user.id);
    res({me,room:{...room.view(r,i),missing},version:v,at:t,canTake,reply})
  }
  const boot=now();
  let hashing=0;
  const server=http.createServer(async(req,res)=>{
    function json(v,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(v))}
    try{
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
      const url=new URL(req.url,'http://localhost'),p=url.pathname;
      if(['GET','HEAD'].includes(req.method)&&assets.has(p)){
        const [type,data]=assets.get(p);
        const zipped=/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'');
        res.setHeader('Vary','Accept-Encoding');
        if(zipped)res.setHeader('Content-Encoding','gzip');
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(zipped?packed.get(p):data)
      }
      if(p==='/health'&&['GET','HEAD'].includes(req.method)){
        try{
          if(file!==':memory:'&&!fs.existsSync(file))return json({ok:false},503);
          stmt('SELECT code FROM rooms LIMIT 1').get();
          if(file!==':memory:'&&process.env.PARTY_DB_ID&&stmt('SELECT guid FROM hosting_identity WHERE id=1').get()?.guid!==process.env.PARTY_DB_ID)
            return json({ok:false},503);
          return json({ok:true,service:'taitouwan'})
        }catch{return json({ok:false},503)}
      }
      if(!p.startsWith('/api/'))return json({error:'无此页面'},404);
      const post=req.method==='POST';
      check(post||req.method==='GET'&&['/api/live','/api/state'].includes(p));
      if(post){
        const source=req.headers.origin;
        check(req.headers['sec-fetch-site']!=='cross-site'&&(!source||source===(origin||'http://'+req.headers.host)),'登录地址与站点地址不符，请从聚会链接进入或请房主核对 PUBLIC_ORIGIN')
      }
      const a=post?await body(req):{},t=now();
      // The production reverse proxy replaces this header with one verified address.
      const forwarded=req.headers['x-forwarded-for'];
      const ip=secure&&process.env.TRUST_PROXY==='1'&&require('node:net').isIP(forwarded)?forwarded:req.socket.remoteAddress;
      const token=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'';
      const sid=digest(token);
      function setCookie(v,age){
        res.setHeader('Set-Cookie',cookie+'='+v+'; Path=/; Max-Age='+age+'; HttpOnly; SameSite=Lax'+(secure?'; Secure':''))
      }
      function signIn(user){
        const value=secret(),ts=now();
        stmt('DELETE FROM sessions WHERE sid=?').run(sid);
        for(const s of streams)if(s.sid===sid)s.res.end();
        stmt('INSERT INTO sessions VALUES(?,?,?)').run(digest(value),user.id,ts+7*DAY);
        setCookie(value,604800);seen.set(user.id,ts);
        return snapshot(user,json,ts)
      }
      if(p==='/api/enter'){
        const known=auth.get(sid,t);
        if(known)return snapshot(known,json,t);
        limiter('enter:'+ip,180,60000);
        const nick=room.nickname(a.nick);
        check(!invite||a.invite===invite,'请向房主确认入场口令');
        const id=crypto.randomUUID(),name='@seat-'+id;
        stmt('INSERT INTO users (id,name,nick) VALUES(?,?,?)').run(id,name,nick);
        return signIn({id,name,nick})
      }
      if(p==='/api/register'||p==='/api/login'){
        const register=p==='/api/register';
        limiter('auth:'+ip,100,60000);
        const name=room.line(a.name,32).normalize('NFKC').toLowerCase();
        check(/^[\p{L}\p{N}_.-]{2,24}$/u.test(name),'账号用 2～24 个汉字、字母、数字或 . _ -');
        limiter('authName:'+name,12,60000);
        check(typeof a.pass==='string'&&a.pass.length>=8&&a.pass.length<=128,'密码需要 8～128 个字符');
        const nick=register?room.nickname(a.nick):'';
        if(register){
          check(!invite||a.invite===invite,'请向房主确认注册口令')
        }
        const old=stmt('SELECT * FROM users WHERE name=?').get(name);
        const salt=old?.salt||secret();
        check(hashing<40,'排队的人太多，请稍后再试');
        hashing++;
        let pw;try{pw=await queuedHash(a.pass,salt)}finally{hashing--}
        let user=old;
        if(register){
          user={id:crypto.randomUUID(),name,nick};
          check(stmt('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?)').run(user.id,name,nick,salt,pw).changes,'账号已存在，请登录')
        }else check(old&&crypto.timingSafeEqual(old.pw,pw),'账号或密码不对');
        return signIn(user)
      }
      const user=auth.get(sid,t);
      if(p==='/api/logout'){
        stmt('DELETE FROM sessions WHERE sid=?').run(sid);
        for(const s of streams)if(s.sid===sid)s.res.end();
        setCookie('',0);return json({me:null,invite:!!invite})
      }
      if(!user){
        if(p==='/api/live'){res.writeHead(204);return res.end()}
        return json({me:null,invite:!!invite,...post?{error:'登录已失效，请重新进入'}:{}},post?401:200)
      }
      const uid=user.id;
      seen.set(uid,t);
      const code=members.get(uid),r=rooms.get(code);
      if(p==='/api/live'){
        check(r&&[...streams].filter(x=>x.uid===uid).length<5);
        res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no','Connection':'keep-alive'});
        const s={res,code,sid,uid};streams.add(s);
        res.on('close',()=>streams.delete(s));
        res.write('retry: 2000\ndata: '+r.version+'\n\n');return
      }
      if(r){
        const prev=r.phase;
        if((r.end&&t>=r.end||r.stage==='emoji'||r.stage==='pick'&&t>=r.g.pickAt)&&room.tick(r,t))save(r,t,false,r.phase===prev)
      }
      if(p==='/api/state')return snapshot(user,json,t,null,url.searchParams.get('v'));
      limiter('action:'+uid,200,10000);
      if(p==='/api/create'||p==='/api/join'){
        const join=p==='/api/join';
        if(join)check(typeof a.code==='string'&&/^[1-9][0-9]{5}$/.test(a.code),'房间码应为六位数字');
        else check(rules.ids.includes(a.game),'请先点选一款游戏');
        if(r&&(join?r.code===a.code:r.host===uid&&r.selected===a.game))return snapshot(user,json,t);
        check(!r,'你还在另一个房间里，先离开再换房');
        limiter('join:'+uid,25,60000);
        const member={id:uid,nick:room.nickname(a.nick===undefined?user.nick:a.nick)};
        if(p==='/api/create'){
          let id;
          do{id=String(crypto.randomInt(100000,1000000))}while(rooms.has(id));
          const newRoom=room.create(id,member,t,a.game);save(newRoom);attach(newRoom)
        }else{
          const target=rooms.get(a.code);check(target,'房间号不对，或房间已经结束');
          room.join(target,member);save(target);attach(target)
        }
        if(member.nick!==user.nick){
          stmt('UPDATE users SET nick=? WHERE id=?').run(member.nick,uid);
          user.nick=member.nick
        }
        return snapshot(user,json,t)
      }
      check(r&&a.code===r.code,'请先回到房间');
      const i=r.people.findIndex(x=>x.id===uid);
      if(p==='/api/leave'){
        check(r.stage==='lobby'||r.stage==='result','本局进行中，可以关掉页面再回来');
        if(r.stage==='result'){
          check(uid===r.host,'请等房主返回房间后再离开');
          room.action(r,i,{phase:r.phase,type:'lobby'},t)
        }
        r.people.splice(i,1);members.delete(uid);
        const next=r.people.find(p=>!p.bot&&t-(seen.get(p.id)??boot)<25000)||r.people.find(p=>!p.bot);
        if(next){if(r.host===uid)r.host=next.id;save(r)}
        else{rooms.delete(code);dirty.delete(code);stmt('DELETE FROM rooms WHERE code=?').run(code)}
        return snapshot(user,json,t)
      }
      check(p==='/api/act');
      // 回执丢失时复用同一座位、同一会话的已成功操作。开题内容、确认票据不进入缓存。
      const retryable=a.op&&['guess','start','draft','submit','aim','pick','choose','vote','switch','commit','select'].includes(a.type);
      let recent,stamp;
      if(retryable){
        check(typeof a.op==='string'&&/^[a-zA-Z0-9-]{12,64}$/.test(a.op));
        const bySeat=receipts.get(r)||new Map();receipts.set(r,bySeat);
        recent=bySeat.get(uid)||new Map();bySeat.set(uid,recent);
        stamp=digest(JSON.stringify(a));
        const prior=recent.get(a.op);
        if(prior&&prior.until>t){
          check(prior.sid===sid&&prior.stamp===stamp,'这次操作已处理，请刷新房间');
          return snapshot(user,json,t,prior.reply)
        }
      }
      if(a.type==='take'){
        check(a.phase===r.phase&&t-(seen.get(r.host)??boot)>45000,'房主还在线或游戏阶段已变化');r.host=uid;save(r);return snapshot(user,json,t)
      }
      if(a.type==='prepareStart'||a.type==='start'){
        check(uid===r.host,'只有房主能开始');
        check(a.phase===r.phase&&['lobby','result'].includes(r.stage)&&a.value===r.selected,'房间或游戏已变化，请重新确认');
        check(r.people.length>=8&&r.people.length<=30,'需要 8～30 人，可让 AI 补齐');
        const missing=absent(r,t);
        check(missing.length===0,'还有同学没到齐，请稍等或回大厅管理座位');
        if(a.type==='prepareStart'){
          check(a.version===r.code+'.'+r.version,'名单发生变化，请核对后再开始');
          const ticket=secret();
          ready.set(r,{uid,ticket,expires:t+45000});
          return json({ack:true,reply:{ticket},at:t})
        }
        const permit=ready.get(r);
        check(permit&&permit.uid===uid&&permit.ticket===a.ticket&&permit.expires>t,'确认已失效，请核对最新人数再开始');
        ready.delete(r)
      }
      // 拒绝跨阶段重放。先校验再提交，阶段内的草稿不通知其他座位。
      const previous=r.stage==='paint'&&a.type==='draft'?r.g.lines:null;
      const reply=room.action(r,i,a,t);
      if(a.type==='remove')members.delete(a.member);
      if(!reply?.miss)save(r,t,reply?.quiet,(a.type==='draft'||a.type==='aim')&&r.phase===a.phase,previous);
      if(retryable){
        if(recent.size>=8)recent.delete(recent.keys().next().value);
        recent.set(a.op,{sid,stamp,reply,until:t+30000})
      }
      if(reply?.quiet)return json({ack:true,reply,at:t});
      snapshot(user,json,t,reply)
    }catch(e){
      const known=e instanceof RangeError;
      if(!known)console.error('请求失败',e.message);
      if(!res.headersSent)json({error:known?e.message:'本次操作未完成，请刷新后再试'},known?400:500);
      else res.end()
    }
  });
  const timers=[setInterval(pulse,160),setInterval(sweep,3600000),setInterval(()=>{
    for(const s of streams){
      if(members.get(s.uid)!==s.code||!auth.get(s.sid,now()))s.res.end();
      else if(!s.res.writableNeedDrain)s.res.write(': ping\n\n')
    }
  },15000)];
  async function close(){
    timers.forEach(clearInterval);for(const s of streams)s.res.end();
    await new Promise(ok=>{server.close(ok);server.closeAllConnections()});
    for(const code of dirty.keys())if(rooms.has(code))persist(rooms.get(code),now());
    db.close()
  }
  return {server,close,pulse}
}
if(require.main===module){
  process.umask(0o077);
  const dir=process.env.DATA_DIR||path.join(__dirname,'.data');
  const origin=(process.env.PUBLIC_ORIGIN||'').replace(/\/$/,'');
  if(origin&&(!/^https?:\/\//.test(origin)||new URL(origin).origin!==origin))throw Error('PUBLIC_ORIGIN 请使用完整站点域名，不含路径');
  if(process.env.NODE_ENV==='production'&&!origin.startsWith('https://'))throw Error('请设置 PUBLIC_ORIGIN 为实际的 https:// 站点地址，再启动生产服务');
  const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||3187);
  const app=make({file:path.join(dir,'party.sqlite'),origin,invite:process.env.INVITE_CODE||''});
  app.server.listen(port,host,()=>console.log('聚会玩已启动 '+(origin||'http://'+host+':'+port)));
  for(const sig of ['SIGINT','SIGTERM'])process.once(sig,async()=>{await app.close();process.exit(0)})
}
module.exports={make};
