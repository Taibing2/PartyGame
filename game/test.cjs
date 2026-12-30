'use strict';
// node --test game/test.cjs  使用临时数据库和可控时间。没有公开快进、改分或查看答案接口。
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {rules,js}=require('./shared.cjs'),{make}=require('./server.cjs');
const E=require('./room.cjs'),{judge}=require('./judge.cjs');
const stroke=[{c:'#abcdef',p:[[2,3],[123,345],[44,190],[195,145]],w:7}];
const actor=i=>({id:'u'+i,nick:'同学'+i});
const go=(r,type,value,i=0,t=r.since+200,more={})=>E.action(r,i,{phase:r.phase,type,value,rev:(r.revisions?.[i]||0)+1,...more},t);
const launch=(n,id,h=1)=>{
  const r=E.create('888888',actor(0),1);
  for(let i=1;i<h;i++)E.join(r,actor(i));
  go(r,'fill',n);go(r,'start',id);return r
};
const expire=r=>{assert(r.end);assert(E.tick(r,r.end+1))};
test('8 到 30 人的八款游戏均可走到最后一页，覆盖每桌和每个画手',()=>{
  for(let n=8;n<=30;n++)for(const id of rules.ids){
    let r=launch(n,id),turns=0;
    while(r.stage!=='result'&&++turns<125){
      const v=E.view(r,0);
      if(v.stage==='choose')go(r,'submit',0);
      else if(v.stage==='edit')go(r,'finish');
      else if(v.stage==='answer'&&id==='major')go(r,'next');
      else if(v.stage==='flash'){
        const opened=go(r,'open',null);
        assert.throws(()=>go(r,'open',null));
        const rev=E.view(r,0);assert(!rev.cfg&&!rev.key&&!rev.seed);
        assert.throws(()=>go(r,'submit',[],0,r.since+500,{key:'bad'}));
        go(r,'submit',[],0,r.end-50,{key:opened.key})
      }else{
        if(v.stage==='aim'){
          for(let i=0;i<n;i++){
            const x=E.view(r,i),b=x.board;
            assert.equal(b.stones.filter(s=>s.t!==null).length,1+Math.ceil((b.n-1)/3));
            assert(!b.known&&!x.aims&&!x.match&&!x.boards);
            assert(!b.stones.some(s=>s.person!==undefined))
          }
        }
        if(v.stage==='pick'){
          assert.equal(!!v.words,v.me===v.artist);
          assert.equal(new Set(r.g.words).size,3);assert(!r.g.logs.some(x=>r.g.words.includes(x.word)))
        }
        expire(r)
      }
    }
    assert.equal(r.stage,'result',n+' '+id);
    let out=E.view(r,0);
    if(id==='major')assert.equal(new Set(out.logs.map(x=>x.topic)).size,12);
    if(id==='chain')for(const b of out.books){assert.equal(b.length,5);assert.equal(new Set(b.map(p=>p.p)).size,5)}
    if(id==='draw')assert.equal(new Set(out.logs.map(x=>x.artist)).size,n);
    if(id==='estimate'){assert.equal(new Set(out.logs.map(x=>x.k)).size,15);assert(out.total.every(t=>t>=0&&t<=1500))}
    if(id==='orange')for(let i=0;i<n;i++)assert.equal(out.movie.filter(f=>f.who===i).length,Math.max(5,Math.ceil(120/n)));
    if(id==='curl'){
      assert.equal(out.roundHistory.length,15);assert.equal(out.rounds,15);
      const sum=Array(n).fill(0);
      for(const [i,row]of out.roundHistory.entries()){
        assert.deepEqual(row.boards.map((b,j)=>rules.Ice.run(b,row.aims[j],true).scores),row.scores);
        if(i)assert.notEqual(row.boards[0].k,out.roundHistory[i-1].boards[0].k);
        const seen=new Set();
        row.boards.forEach((b,table)=>b.stones.forEach((stone,slot)=>{
          const team=row.ranks.find(x=>x.t===stone.t);
          const gain=team.raw/team.n+row.scores[table][slot]/2;
          assert(Math.abs(gain-row.gains[stone.person])<1e-9);sum[stone.person]+=gain;seen.add(stone.person)
        }));
        assert.equal(seen.size,n)
      }
      assert(sum.every((x,i)=>Math.abs(x-out.total[i])<1e-9))
    }
  }
});
test('客户端不含画手词表和接龙答案生成器，选单只展示当前八款',()=>{
  assert.deepEqual(new Set(rules.ids),new Set(['lunch','emoji','curl','orange','draw','chain','estimate','major']));
  for(const s of ['const PenSet=','const Relay=','const voteDeck=','const catalogItems=','const backups='])assert(!js.includes(s))
});
test('接龙只送上一页。超时收草稿，空白保留。画手与猜手权限分开',()=>{
  const r=launch(8,'chain',8);
  go(r,'draft','第一页');
  assert.throws(()=>go(r,'draft','过期草稿',0,r.since+20,{rev:1}));expire(r);
  const i=r.g.owners[0][1],j=r.g.owners[0][2];
  assert.deepEqual(E.view(r,i).previous,{txt:'第一页'});
  for(let x=0;x<8;x++)if(x!==i)assert(E.view(r,x).previous.empty);
  go(r,'draft',stroke,i);expire(r);
  assert.deepEqual(E.view(r,j).previous,{lines:stroke});
  assert(!JSON.stringify(E.view(r,j)).includes('第一页'));
  assert.throws(()=>go(r,'draft',stroke,j));
  const d=launch(8,'draw',8),a=d.g.artist,b=(a+1)%8;
  assert.throws(()=>go(d,'pick',0,b));
  go(d,'pick',1,a);
  assert(!E.view(d,b).word&&!E.view(d,b).words);
  assert.throws(()=>go(d,'draft',stroke,b));
  go(d,'draft',stroke,a);assert.deepEqual(E.view(d,b).lines,stroke);
  assert(go(d,'guess','猜不出',b).miss);assert(go(d,'guess',d.g.word,b).correct);
  assert.throws(()=>go(d,'guess',d.g.word,b));expire(d);assert(d.g.total[b]===30&&d.g.total[a]===6)
});
test('快闪只收动作，20 个同种子结果可重复，表现关不加时间分',()=>{
  for(let k=0;k<20;k++)for(let seed=0;seed<25;seed++){
    const cfg={k,round:0,seed,ascending:!!(seed%2)};
    const idle=judge(cfg,[],30000);
    assert.deepEqual(idle,judge(cfg,[],30000));assert(idle.at>0&&idle.at<20000);
    assert(!judge(cfg,[[12,'score',100]],100));
    if([4,7,11].includes(k))assert.equal(idle.time,0)
  }
  assert.equal(judge({k:11,seed:8},[[3000,'go',0]],3001).score,100);
  assert.equal(judge({k:11,seed:8},[[3000,'go',0]],3001).time,0);
  assert.equal(judge({k:11},[[4000,'go',0]],2000),null);
  assert.equal(judge({k:10},[[12,'go',0]],12).score,0);
  assert.equal(judge({k:13},[[500,'tap',8]],5000),null)
});
function fixture(t,save=false){
  let clock=Date.now(),server,base;
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'classgame-'));
  async function boot(){
    server=make({now:()=>clock,test:true,file:save?path.join(dir,'test.sqlite'):':memory:'});
    await new Promise(ok=>server.server.listen(0,'127.0.0.1',ok));
    base='http://127.0.0.1:'+server.server.address().port
  }
  t.after(async()=>{await server.close();fs.rmSync(dir,{recursive:true,force:true})});
  const client=i=>{
    let cookie='',r,version='',rev=0;
    const api=async(path,data,status=200)=>{
      const response=await fetch(base+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
      const value=await response.json();
      assert.equal(response.status,status,path+' '+(value.error||''));
      if(response.headers.has('set-cookie')){
        assert.match(response.headers.get('set-cookie'),/HttpOnly/);
        cookie=response.headers.get('set-cookie').split(';')[0]
      }
      if('room' in value){r=value.room;version=value.version||''}
      return value
    };
    const info={name:'player'+i,nick:'同学'+i,pass:'class-party-fixture'+i};
    return {api,reg:()=>api('register',info),login:()=>api('login',info),state:async()=>(await api('state')).room,
      post:(type,value,status=200,extra={})=>api('act',{code:r.code,phase:r.phase,type,value,rev:++rev,...extra},status),
      start:async id=>{
        await api('state');
        const post=(type,extra={})=>api('act',{code:r.code,phase:r.phase,type,value:id,...extra});
        if(r.selected!==id)await post('select');
        const {reply}=await post('prepareStart',{version});
        return post('start',{ticket:reply.ticket})
      },get version(){return version},
      live:()=>fetch(base+'/api/live',{headers:{cookie}}),get r(){return r}}
  };
  return {boot,client,restart:async()=>{await server.close();await boot()},
    advance:ms=>{clock+=ms;server.pulse()},expire:r=>{clock=r.end+1;server.pulse()},url:()=>base}
}
test('两个独立登录、房间重启、旧请求、移交、口令、越权、草稿与隔离',async t=>{
  const f=fixture(t,true);await f.boot();
  const a=f.client(0),b=f.client(1),c=f.client(2);
  await Promise.all([a.reg(),b.reg(),c.reg()]);await a.api('create',{game:'chain'});
  const first=a.r.code;
  await c.api('create',{game:'major'});assert.notEqual(first,c.r.code);
  await c.post('fill',20,400,{code:first});
  await a.post('fill',8);await b.api('join',{code:first});
  assert.equal(b.r.people.filter(x=>x.bot).length,6);
  await b.post('start','chain',400);
  await a.start('chain');await b.state();
  await b.post('draft','台灯在跳绳');await f.restart();
  assert.equal((await b.state()).draft.txt,'台灯在跳绳');await b.post('submit','台灯在跳绳');
  await b.post('submit','重复',400);await a.post('submit','书包坐公交');
  await b.state();assert.equal(b.r.end-b.r.since,60000);
  await a.post('lobby');await a.start('curl');assert.equal(a.r.stage,'iceIntro');assert(!a.r.board);assert.equal(a.r.rounds,15);
  await f.restart();assert.equal((await a.state()).stage,'iceIntro');
  f.expire(a.r);await a.state();assert.equal(a.r.stage,'prepare');f.expire(a.r);await b.state();
  assert.equal(b.r.stage,'aim');await b.post('aim',b.r.board.goals[0],200,{locked:true});
  await f.restart();assert((await b.state()).locked);
  f.expire(b.r);await a.state();assert.equal(a.r.stage,'sliding');assert(!a.r.roundHistory);
  f.expire(a.r);await a.state();assert.equal(a.r.stage,'rest');assert.equal(a.r.end-a.r.since,5000);
  const partial=a.r.total;
  await f.restart();assert.deepEqual((await a.state()).total,partial);
  await a.post('lobby');assert.equal((await c.state()).people.length,1);
  await a.api('logout',{});assert.equal((await a.api('state')).me,null);
  await a.api('login',{name:'player0',pass:'wrong-password'},400);
  await a.login();assert.equal(a.r.code,first);
  await b.state();await b.post('take',null,400);f.advance(46000);
  await b.post('take');assert.equal(b.r.host,b.r.me);await a.post('start','major',400);
  await b.api('leave',{code:first});assert.equal((await a.state()).host,a.r.me);
  for(const name of ['server.cjs','room.cjs','data/party.sqlite','lib/ballots.js'])assert.equal((await fetch(f.url()+'/'+name)).status,404)
});
test('30 账号与 30 条事件流，平票、重复提交和五页并发传画',async t=>{
  const f=fixture(t);await f.boot();
  const group=Array.from({length:30},(_,i)=>f.client(i)),host=group[0];
  await Promise.all(group.map(c=>c.reg()));await host.api('create',{game:'major'});
  const code=host.r.code;await Promise.all(group.slice(1).map(c=>c.api('join',{code})));
  const patients=await Promise.all(group.map(c=>c.live()));
  const late=f.client(31);await late.api('enter',{nick:'小陈'});
  await late.api('join',{code},400);assert.equal(await late.state(),null);
  const readers=patients.map(res=>{assert.equal(res.status,200);return res.body.getReader()});
  await Promise.all(readers.map(x=>x.read()));await host.start('major');
  await Promise.all(readers.map(async x=>{const msg=await x.read();assert.match(new TextDecoder().decode(msg.value),/data: \d+/)}));
  await Promise.all(group.map(c=>c.state()));
  assert.equal(new Set(group.map(c=>c.r.me)).size,30);
  const old=host.r.phase;
  await Promise.all(group.map((c,i)=>c.post('submit',i%2)));
  const views=await Promise.all(group.map(c=>c.state()));
  for(const r of views){
    assert.equal(r.stage,'answer');assert.deepEqual(r.logs[0].counts.slice(0,2),[15,15]);assert(r.total.every(x=>x===1))
  }
  await host.post('submit',1,400,{phase:old});
  await Promise.all(readers.map(x=>x.cancel()));
  await host.post('lobby');await host.start('chain');
  const writers=group.map((p,i)=>[{c:'#193d38',w:7,p:Array.from({length:320},(_,j)=>[j,i*10])}]);
  for(let page=0;page<5;page++){
    const all=await Promise.all(group.map(p=>p.state()));
    assert(all.every(v=>v.round===page));
    if(page===2||page===4)assert.deepEqual(new Set(all.map(v=>v.previous.lines[0].p[0][1])),new Set(writers.map(w=>w[0].p[0][1])));
    if(page%2)await Promise.all(group.map((p,i)=>p.post('draft',writers[i])));
    await Promise.all(group.map((p,i)=>p.post('submit',page%2?writers[i]:'一只猫'+i)))
  }
  const bookviews=await Promise.all(group.map(p=>p.state()));
  assert(bookviews.every(v=>v.stage==='result'&&v.books.length===30&&v.books.every(b=>b.length===5)));
  assert.deepEqual(bookviews[0].books,bookviews.at(-1).books)
});


test('2 个真人会话与 18 个 AI 在同一房间连续完成全部八款',async t=>{
  const f=fixture(t,true);await f.boot();
  const a=f.client(1),b=f.client(2),players=[a,b];
  const sync=()=>Promise.all(players.map(p=>p.state()));
  const both=async(type,fn)=>{await Promise.all(players.map((p,i)=>p.post(type,fn(p,i))));await sync()};
  await a.reg();await b.reg();await a.api('create',{game:'chain'});await a.post('fill',20);
  await b.api('join',{code:a.r.code});await sync();
  for(const id of rules.ids){
    await a.start(id);await sync();
    assert.equal(a.r.people.filter(x=>x.bot).length,18);
    let turns=0;
    while(a.r.stage!=='result'&&++turns<130){
      assert.equal(a.r.phase,b.r.phase);
      const phase=a.r.phase;
      switch(a.r.stage){
        case 'lineup':case 'requeue':await both('choose',(_,i)=>i);f.expire(a.r);break;
        case 'emoji':case 'emojiShow':case 'emojiReady':
          f.expire(a.r);await sync();if(a.r.phase===phase)f.expire(a.r);break;
        case 'iceIntro':case 'served':case 'rest':case 'sliding':f.expire(a.r);break;
        case 'choose':await both('submit',(_,i)=>i);break;
        case 'edit':await both('submit',(p,i)=>p.r.hand.map(x=>({...x,a:i+2,lines:stroke,done:true})));break;
        case 'page':
          if(a.r.round===1){
            await both('draft',()=>stroke);await f.restart();await sync();assert.deepEqual(b.r.draft.lines,stroke)
          }
          await both('submit',(p,i)=>p.r.round%2?stroke:'西瓜追着香蕉'+i);break;
        case 'aim':await both('aim',p=>p.r.board.goals[0]);f.expire(a.r);break;
        case 'pick':{
          const artist=players.find(p=>p.r.words);
          if(artist)await artist.post('pick',1);else f.expire(a.r);break
        }
        case 'paint':{
          const artist=players.find(p=>p.r.artist===p.r.me);
          if(artist){
            const guesser=artist===a?b:a;
            await artist.post('draft',stroke);await sync();
            assert.deepEqual(guesser.r.lines,stroke);assert(!guesser.r.word);
            await guesser.post('guess',artist.r.word);await sync();
            assert(guesser.r.won);await artist.post('submit',stroke);if(artist.r.stage==='paint')f.expire(artist.r)
          }else{
            await a.post('giveup',null,400);f.advance(7600);await sync();assert(a.r.lines.length>0);
            assert.deepEqual(b.r.lines,a.r.lines);f.expire(a.r)
          }
          break
        }
        case 'flash':{
          const opp=await Promise.all(players.map(p=>p.post('open')));
          const [{reply:x},{reply:y}]=opp;
          assert.deepEqual(x.cfg,y.cfg);assert.notEqual(x.key,y.key);
          await a.post('submit',[],400,{key:y.key});await b.post('open',null,400);
          f.advance(Math.round(judge(x.cfg,[],30000).at)+200);
          await Promise.all(players.map((p,i)=>p.post('submit',[],200,{key:opp[i].reply.key})));break
        }
        case 'answer':if(id==='major'){await a.post('next');break}
        case 'prepare':
        case 'read':f.expire(a.r);break;
        default:assert.fail(a.r.stage)
      }
      await sync();assert(a.r.phase>phase,a.r.stage+' '+id+' 没有推进')
    }
    assert.equal(a.r.stage,'result');assert.equal(b.r.stage,'result');assert.deepEqual(a.r.total,b.r.total);
    if(id==='orange'){
      assert.deepEqual(a.r.movie,b.r.movie);
      for(const p of players)assert.equal(p.r.movie.filter(x=>x.who===p.r.me&&x.a===p.r.me+2).length,6)
    }
    if(id==='chain')assert.deepEqual(a.r.books,b.r.books);
    if(id==='curl')assert.deepEqual(a.r.roundHistory,b.r.roundHistory);
    if(['emoji','lunch','curl','estimate','draw','major'].includes(id)){
      assert.deepEqual(a.r.record,b.r.record);assert.deepEqual(a.r.total,a.r.record.map(x=>x.score))
    }else assert(!a.r.record);
    if(id==='draw')assert.equal(a.r.logs.length,20);
    assert.deepEqual(a.r.overall,b.r.overall);
    await a.post('lobby');await sync()
  }
  assert.equal(Object.keys(a.r.records).length,6);
  assert(a.r.overall.every(x=>x.games===6&&x.score>=0&&x.score<=600));
  const scores=a.r.overall;await f.restart();
  await sync();assert.deepEqual(a.r.overall,scores);assert.deepEqual(b.r.overall,scores)
});


test('仅提供联机版本，阻止嵌入第三方页面',async()=>{
  for(const cfg of [{},{origin:'https://party.example'}]){
    const a=make(cfg);
    try{
      await new Promise(ok=>a.server.listen(0,'127.0.0.1',ok));
      const base='http://127.0.0.1:'+a.server.address().port;
      const page=await fetch(base+'/phone');assert.equal(page.status,404);
      const index=await fetch(base+'/'),policy=index.headers.get('content-security-policy');
      assert(policy.includes("frame-ancestors 'none'"));
      assert(policy.includes("script-src 'self';"));
      assert.equal((await fetch(base+'/touch/practice.js')).status,404)
    }finally{await a.close()}
  }
});
test('脚本长线笔迹按长度推进，末帧与完整画稿一致',()=>{
  const {sketch}=require('./bots.cjs');
  const source={lines:[{c:'#124132',w:7,p:[[10,10],[110,10]]}]};
  assert.deepEqual(sketch(source,0),[]);
  assert.deepEqual(sketch(source,6750)[0].p,[[10,10],[60,10]]);
  assert.deepEqual(sketch(source,13500),source.lines)
});

test('只填名称入场，允许重名，重启恢复原座位，过期后不能凭昵称认领',async t=>{
  const f=fixture(t,true);await f.boot();
  const a=f.client(0),b=f.client(1),guest={nick:'小林'};
  for(const nick of [null,'','　','\u200b\u200d','超'.repeat(13)])await a.api('enter',{nick},400);
  assert.deepEqual((await a.api('enter',guest)).me,{nick:'小林',name:'',quick:true});
  await a.api('create',{game:'chain'});
  const code=a.r.code;
  await b.api('enter',guest);await b.api('join',{code});await a.state();
  assert.deepEqual(a.r.people.map(p=>p.nick),['小林','小林']);
  assert.notEqual(a.r.people[0].member,a.r.people[1].member);
  await a.post('fill',8);await a.start('lunch');await b.state();
  await a.post('choose',1);await b.post('choose',2);
  await f.restart();await b.state();
  assert.equal((await a.api('enter',{nick:'改名'})).me.nick,'小林');
  assert.equal(a.r.me,0);assert.equal(b.r.me,1);assert.equal(a.r.code,code);assert.equal(b.r.code,code);
  assert.equal(a.r.choice,1);assert.equal(b.r.choice,2);
  f.advance(7*86400000+1);
  assert.equal((await a.api('state')).me,null);
  assert.equal((await a.api('enter',guest)).room,null);
});
test('HTTPS 反代的入口、注册口令、会话回读与退出',async t=>{
  const origin='https://party.example',invite='同学聚会',srv=make({origin,invite,test:true});
  await new Promise(ok=>srv.server.listen(0,'127.0.0.1',ok));
  t.after(()=>srv.close());
  const base='http://127.0.0.1:'+srv.server.address().port;
  const api=(path,data,cookie='',source=origin)=>fetch(base+'/api/'+path,{
    headers:{origin:source,cookie,'Content-Type':'application/json'},
    method:data?'POST':'GET',body:data?JSON.stringify(data):undefined
  });
  const info={name:'guest-test',nick:'小林',pass:'local-only-guest',invite};
  assert.equal((await api('enter',{nick:info.nick})).status,400);
  assert.equal((await api('enter',info,'','http://party.example')).status,400);
  assert.equal((await api('register',{...info,nick:' '})).status,400);
  for(const path of ['enter','register','login']){
    const response=await api(path,info);assert.equal(response.status,200);
    const set=response.headers.get('set-cookie');
    assert.match(set,/^__Host-taitouwan=/);
    assert.match(set,/Path=\/; Max-Age=604800; HttpOnly; SameSite=Lax; Secure/);
    const cookie=set.split(';')[0];
    assert.equal((await (await api('state',null,cookie)).json()).me.nick,info.nick);
    assert.equal((await api('logout',{},cookie)).status,200);
    assert.equal((await (await api('state',null,cookie)).json()).me,null)
  }
});
test('四个单独的房间积分榜，重名分开，重复查看、中断和换座均不重记',()=>{
  const r=launch(8,'major',8);
  r.people[1].nick=r.people[0].nick;
  for(let game=0;game<2;game++){
    if(game)go(r,'start','major');
    for(let j=0;j<12;j++){
      for(let i=0;i<8;i++)go(r,'submit',+(i===1),i);
      go(r,'next')
    }
    for(let i=0;i<3;i++){
      const v=E.view(r,0);
      assert.equal(v.record[0].games,game+1);assert.equal(v.record[0].score,12*(game+1));assert.equal(v.record[1].score,0)
    }
  }
  go(r,'start','major');go(r,'submit',0);go(r,'lobby');
  for(const id of ['draw','estimate','curl']){
    go(r,'start',id);
    let guard=0;
    while(r.stage!=='result'&&guard++<100){
      expire(r)
    }
    assert.equal(r.stage,'result');
    const v=E.view(r,0);
    assert.deepEqual(v.record.map(x=>x.score),v.total);
    assert(v.record.every(x=>x.games===1));
    go(r,'lobby')
  }
  const boards=E.view(r,0).records;
  assert.deepEqual(Object.keys(boards).sort(),['curl','draw','estimate','major']);
  assert.equal(boards.major[0].score,24);assert.equal(boards.major[1].score,0);
  go(r,'remove',1,0,r.since+100,{member:r.people[1].id});go(r,'fill',8);
  assert.equal(E.view(r,0).records.major.at(-1),null);
});
test('五个窗口只在换队时公布容量。刚好 +1、超额 0、未满按菜价，第二轮仍能上车',()=>{
  const r=launch(8,'lunch',8);
  for(let meal=0;meal<3;meal++){
    const v=E.view(r,0);assert(!v.stock&&!v.before);assert.equal(v.menu.length,5);
    assert.deepEqual([...v.values].sort(),[2,3,4,5,6]);assert.equal(v.end-v.since,8000);
    r.g.stock=[2,2,2,2,1];
    for(let i=0;i<7;i++)go(r,'choose',i%5,i);
    assert(!E.view(r,0).stock);assert.throws(()=>go(r,'choose',5));expire(r);
    const other=E.view(r,1);assert.deepEqual(other.before,[2,2,1,1,1]);
    const choice=[0,0,1,1,1,2,3,4];
    choice.forEach((x,i)=>{go(r,'choose',x,i);if(!i)assert.deepEqual(E.view(r,1),other)});
    expire(r);
    const prizes=choice.map(i=>i===1?0:v.values[i]+Number(i===0||i===4));
    assert.deepEqual(r.g.logs.at(-1).bonus,prizes);assert.equal(E.view(r,7).logs.at(-1).gain,v.values[4]+1);
    if(meal<2)expire(r)
  }
  assert.equal(r.stage,'result');assert.equal(new Set(r.g.logs.map(x=>x.menuId)).size,3)
});

test('表情题库分层混抽，二十局用完 360 题，答案不随题面下发',()=>{
  const {groups,normalize}=require('./riddles.cjs'),deck=groups.flat(2);
  assert.equal(groups.length,3);
  for(const topic of groups)assert.deepEqual(topic.map(arr=>arr.length),Array(6).fill(20));
  for(const key of [x=>x.answer,x=>x.icons.join('')])assert.equal(new Set(deck.map(key)).size,360);
  const seen=new Set(),aliases=new Set();
  assert(deck.filter(c=>c.icons.includes('↵')||c.layout!=='plain').length>=90);
  for(const card of deck){
    assert(!card.hint.includes(card.answer),'提示直接给出了答案 '+card.answer);
    assert(!card.icons.includes('')&&card.icons.filter(x=>x==='↵').length<3);
    assert(card.why&&card.hint&&card.icons.length>=2&&card.keys.includes(normalize(card.answer)));
    for(const k of card.keys){assert(k&&!aliases.has(k),k);aliases.add(k)}
  }
  assert.equal(normalize(' Ｐ.ＰＴ！ '),'ppt');
  assert(!js.includes('烟、酒、生')&&!js.includes('七”读作“期'));
  const r=launch(8,'emoji',8);
  for(let k=0;k<20;k++){
    if(k)go(r,'start','emoji');
    expire(r);
    const topics=[];assert.equal(new Set(r.g.order.map(String)).size,18);
    for(let j=0;j<18;j++){
      if(j)expire(r);
      const v=E.view(r,0),card=r.g.puzzle;
      assert.equal(v.stage,'emoji');assert.equal(v.round,j);
      assert(!v.logs&&!v.bots&&!v.order&&!v.bonus);
      assert.deepEqual(Object.keys(v.puzzle).sort(),['icons','layout']);
      assert(!v.puzzle.hint&&!v.puzzle.initial);
      assert(!seen.has(card.answer),card.answer);seen.add(card.answer);
      assert.notEqual(topics.at(-1),card.category);topics.push(card.category);
      if(j%3===2)assert.equal(new Set(topics.slice(-3)).size,3);
      assert.equal(card.level,r.g.order[j][1]);
      assert.equal(go(r,'guess','「'+card.keys.at(-1)+'！」',0,r.since+720).hit,3);
      expire(r)
    }
    assert.equal(r.stage,'result');assert.equal(r.g.logs.length,18);
    assert.equal(E.view(r,0).overall[0].score,(k+1)*100)
  }
  assert.equal(seen.size,360)
});
test('抢答截止前 1 毫秒不延长，同刻按接受顺序发 3、2、1 分，重发不计分',()=>{
  const r=launch(8,'emoji',8);expire(r);
  const {answer,hint}=r.g.puzzle,phase=r.phase,until=r.end,base=r.since;
  assert.equal(until-base,18000);
  const hidden=E.view(r,0).puzzle;
  assert(go(r,'guess','完全没猜到',0,base+1).miss);
  assert(go(r,'guess',answer,0,base+10).retry);
  assert.throws(()=>go(r,'guess','  ',0,base+800));
  E.tick(r,base+7999);assert.deepEqual(E.view(r,0).puzzle,hidden);
  E.tick(r,base+8000);assert.equal(E.view(r,0).puzzle.hint,hint);
  E.tick(r,base+14000);assert.equal(E.view(r,0).puzzle.initial,[...answer][0]);
  assert.equal(go(r,'guess',answer,0,until-1).hit,3);
  assert.equal(r.end,until);assert.equal(r.phase,phase);
  assert.equal(go(r,'guess',answer,1,until-1).hit,2);
  assert.throws(()=>go(r,'guess',answer,0,until));
  assert.equal(go(r,'guess',answer,2,r.end-1).hit,1);
  assert.throws(()=>go(r,'guess',answer,3,r.end));assert.equal(r.end,until);
  const v=E.view(r,3);assert.equal(v.first,0);assert.equal(v.solved,3);assert.equal(v.gain,0);assert(!v.logs);
  expire(r);assert.deepEqual(E.view(r,0).total,[3,2,1,0,0,0,0,0]);
  assert.equal(E.view(r,1).logs[0].answer,answer);
  expire(r);assert.throws(()=>go(r,'guess',answer,3,r.since+1,{phase}));
  assert.equal(E.view(r,0).first,null)
});
test('总榜 8～30 人等距，平分并列占用的名次，保留原判同分规则，零分局例外',()=>{
  const pts=(raw,tie)=>E.award(raw,tie).map(E.showPoints);
  for(let n=8;n<=30;n++){
    const a=Array.from({length:n},(_,i)=>n-i),one=E.award(a);
    assert.equal(E.showPoints(one[0]),100);assert.equal(one.at(-1),0);
    for(const raw of [a,a.map(v=>v%3),a.map(()=>12),a.map(v=>+(v===n))]){
      const u=E.award(raw);
      assert(u.every(Number.isSafeInteger));
      assert.equal(E.showPoints(u.reduce((s,x)=>s+x,0)),n*50);
      assert.deepEqual(E.award(raw.map(x=>x*1200)),u)
    }
    assert(pts(a.map(()=>1)).every(x=>x===50));
    assert(pts(a.map(()=>0),a).every(x=>x===0))
  }
  const tied=[7,6,6,5,4,3,2,1];
  assert.deepEqual(pts(tied),[100,78.57,78.57,57.14,42.86,28.57,14.29,0]);
  assert.deepEqual(pts(tied,[0,1,2]),[100,71.43,85.71,57.14,42.86,28.57,14.29,0])
});
test('脚本与真人同榜，原创只展示，原房续局原分与总榜分别累计，没有误记、重复或转移',()=>{
  const r=launch(8,'emoji');expire(r);const first=r.since+8200;
  r.g.bots=[{i:3,at:first},{i:5,at:first+4000}];
  E.tick(r,first);assert.equal(r.end,first+4000);
  assert.equal(go(r,'guess',r.g.puzzle.answer,0,first+799).hit,2);
  expire(r);
  while(r.stage!=='result'){if(r.stage==='emoji')r.g.bots=[];expire(r)}
  const v=E.view(r,0);
  assert.deepEqual(v.total,[2,0,0,3,0,0,0,0]);assert(v.people[3].bot);
  assert.equal(v.earned[3],100);assert.equal(v.overall[0].score,85.71);
  assert.equal(v.record[3].score,3);assert.equal(v.record[3].points,100);
  for(const id of ['orange','chain']){
    go(r,'start',id);
    while(r.stage!=='result'){if(r.stage==='edit')go(r,'finish');else expire(r)}
    assert.deepEqual(E.view(r,0).overall,v.overall);assert(!E.view(r,0).earned)
  }
  go(r,'start','major');go(r,'submit',0);go(r,'lobby');
  assert.deepEqual(E.view(r,0).overall,v.overall);
  go(r,'start','major');
  for(let j=0;j<12;j++){go(r,'submit',0);go(r,'next')}
  const second=E.view(r,0);assert(second.overall.every(x=>x.games===2));
  assert.equal(E.showPoints(E.award(v.total)[0]+E.award(second.total)[0]),second.overall[0].score);
  go(r,'lobby');
  const final=E.view(r,0);assert.deepEqual(final.overall,second.overall);
  assert.deepEqual(Object.keys(final.records).sort(),['emoji','major']);
  assert.equal(final.records.emoji[0].score,2);
  E.join(r,actor(1));assert.equal(E.view(r,1).overall[1],null);
  assert.equal(E.view(r,1).records.emoji[1],null);
  assert.deepEqual(E.view(r,0).overall[0],second.overall[0])
});


test('开房与直接加入幂等，两次确认绑定名单、房主、游戏、期限，断线回座且重开仍要确认',async t=>{
  const f=fixture(t,true);await f.boot();
  const a=f.client(0),b=f.client(1),c=f.client(2);
  for(const p of [a,b,c])await p.api('enter',{nick:'小杨'});
  await a.api('create',{game:'不存在'},400);
  await a.api('create',{game:'emoji',nick:'　'},400);
  await a.api('create',{game:'emoji',nick:'老杨'});
  const code=a.r.code;assert.match(code,/^[1-9]\d{5}$/);
  assert.equal((await a.api('create',{game:'emoji'})).me.nick,'老杨');assert.equal(a.r.code,code);
  const arm=async()=> (await a.post('prepareStart',a.r.selected,200,{version:a.version})).reply.ticket;
  const start=(ticket,status=400)=>a.post('start',a.r.selected,status,{ticket});
  await a.post('prepareStart','emoji',400,{version:a.version});await a.post('fill',8);await start();
  const first=await arm(),old=a.version;
  await b.api('join',{code:'012345'},400);
  await b.api('join',{code,nick:'老杨'});assert.equal(b.r.me,1);
  await b.api('join',{code,nick:'另一个名字'});assert.equal(b.r.people[1].nick,'老杨');
  await b.post('prepareStart','emoji',400,{version:b.version});
  await a.post('prepareStart','emoji',400,{version:old});await start(first);
  await a.state();assert.equal(a.r.people.length,8);assert.equal(a.r.people.filter(p=>p.bot).length,6);
  const second=await arm();
  await a.post('select','major');await start(second);await a.post('select','emoji');
  const third=await arm();await f.restart();
  assert.deepEqual((await a.state()).missing,[1]);
  await b.state();await a.state();await start(third);
  const fourth=await arm();f.advance(45001);
  assert.deepEqual((await a.state()).missing,[1]);
  await a.post('prepareStart','emoji',400,{version:a.version});
  await b.state();await a.state();await start(fourth);
  const fifth=await arm(),member=a.r.people[1].member;
  await b.api('leave',{code});await c.api('join',{code});await a.state();
  assert.equal(a.r.people.length,7);await a.post('fill',8);
  await start(fifth);await a.post('transfer',1,400,{member});await a.post('remove',1,400,{member});
  await b.api('join',{code});await a.state();
  const sixth=await arm();
  await a.post('transfer',1,200,{member:a.r.people[1].member});await start(sixth);
  await c.state();assert.equal(c.r.me,c.r.host);
  await c.post('transfer',0,200,{member:c.r.people[0].member});
  await c.api('leave',{code});await a.state();await a.post('fill',8);
  const ticket=await arm();await start(ticket,200);assert.equal(a.r.stage,'emojiReady');
  await start(ticket);await c.api('join',{code},400);await a.api('leave',{code},400);
  const seat=(await b.state()).me;await b.api('join',{code});assert.equal(b.r.me,seat);
  f.expire(a.r);await a.state();await b.state();assert.equal(a.r.stage,'emoji');
  const answer=require('./riddles.cjs').groups.flat(2).find(x=>x.icons.join('')===a.r.puzzle.icons.join('')).answer;
  const race=await Promise.all([a.post('guess',answer),b.post('guess',answer)]);
  assert.deepEqual(race.map(x=>x.reply.hit).sort(),[2,3]);await a.state();
  const deadline=a.r.end,who=a.r.first;await f.restart();await a.state();await b.state();
  assert.equal(a.r.first,who);assert.equal(a.r.end,deadline);
  assert.equal(a.r.gain+b.r.gain,5);await a.post('guess',answer,400);
  f.expire(a.r);await a.state();assert.equal(a.r.logs[0].answer,answer);
  while(a.r.stage!=='result'){f.expire(a.r);await a.state();await b.state()}
  assert.equal(a.r.overall[0].games,1);await start(ticket);
  await start(await arm(),200);assert.equal(a.r.stage,'emojiReady');await a.post('lobby');
  assert.equal(a.r.code,code);assert.equal(a.r.overall[0].games,1);
  await a.post('select','curl');assert.equal((await b.state()).selected,'curl');
  assert.deepEqual(a.r.overall,b.r.overall)
});

test('画猜自动轮转，8～30 人按猜手数向上取整，首中、过线、最后一秒只缩不涨',()=>{
  for(let n=8;n<=30;n++){
    const r=launch(n,'draw',n),artist=r.g.artist;
    go(r,'pick',0,artist);const t=r.since,word=r.g.word;
    const guesses=r.people.map((_,i)=>i).filter(i=>i!==artist);
    assert.equal(r.end-t,120000);assert.equal(r.g.threshold,Math.ceil((n-1)/3));
    const first=t+1250,cut=Math.ceil((n-1)/3);
    guesses.forEach((i,j)=>{
      assert(!E.view(r,i).word);
      go(r,'guess',word,i,first+100*j);
      if(!j)assert.equal(r.end,first+30000);
      if(j===cut-2)assert.equal(r.end,first+30000);
      if(j===cut-1)assert.equal(r.end,first+100*j+10000)
    });
    assert.equal(r.stage,'answer');assert.equal(r.end-r.since,2400);assert(r.g.total.every(x=>x===0));assert(r.g.logs.at(-1).voided);
    assert.throws(()=>go(r,'next'));expire(r);assert.equal(r.stage,'pick');assert.notEqual(artist,r.g.artist);
    go(r,'pick',2,r.g.artist);
    const end=r.end;
    for(const i of guesses.filter(i=>i!==r.g.artist).slice(0,cut)){
      go(r,'guess',r.g.word,i,end-500);assert.equal(r.end,end)
    }
    expire(r);assert.equal(r.stage,'answer')
  }
});
test('六张冰面每个圈的中心、边缘与外侧、各桌公平、原始落点和进心率',()=>{
 const {Ice}=rules;
 const distributions=new Set();
 for(let n=8;n<=30;n++)for(let k=0;k<Ice.maps.length;k++){
   const match=Ice.setup(n,k);
   for(const b of match.boards){
     assert.equal(b.goals.length,6);
     assert.deepEqual(b.goals,match.boards[0].goals);assert.deepEqual(b.prizes,match.boards[0].prizes);
     assert.deepEqual(b.prizes.slice().sort(),[2,4,4,6,6,8]);distributions.add(b.prizes.join());
     for(const [i,[x,y]] of b.goals.entries()){
       assert(b.stones.every(({p})=>Math.hypot(x-p[0],y-p[1])>b.R+b.r));
       assert(b.goals.every(([u,v],j)=>i===j||Math.hypot(x-u,y-v)>2*(b.R+b.r)));
       assert.deepEqual(Ice.landing(b,x,y),{center:true,points:b.prizes[i],ring:i});
       assert.deepEqual(Ice.landing(b,x+b.R+.05,y),{center:false,points:b.prizes[i]/2,ring:i});
       assert.equal(Ice.value(b,x+b.R+b.r-.05,y),b.prizes[i]/2);
       assert.equal(Ice.value(b,x+b.R+b.r+.05,y),0)
     }
   }
   const runs=Ice.play(match,match.boards.map(Ice.shots),false);
   for(const row of runs.ranks){
     const land=match.boards.flatMap((b,j)=>b.stones.flatMap((s,i)=>s.t===row.t?[runs.runs[j].land[i]]:[]));
     assert.equal(row.centers,land.filter(x=>x.center).length);
     assert.equal(row.raw,land.reduce((a,x)=>a+x.points,0))
   }
 }
 assert(distributions.size>25)
});
test('8、20、30 人各模拟 5000 餐，高分菜平均份数递减，每餐有余量',t=>{
 const {portions}=require('./recess.cjs');
 for(const n of [8,20,30]){
   const sum=[0,0,0,0,0];
   for(let j=0;j<5000;j++){
     const s=portions(n,[2,3,4,5,6]);
     assert.equal(s.reduce((a,b)=>a+b),n+Math.round(n/10));
     s.forEach((v,i)=>{assert(v>=1);sum[i]+=v})
   }
   assert(sum.every((s,i)=>!i||sum[i-1]>s));
   t.diagnostic(n+' 人 2～6 分菜的平均份数 '+sum.map(x=>(x/5000).toFixed(2)).join(' / '))
 }
});


test('快闪每关按全场人数定价，8～30 人的首末、并列、失误和部分完成',()=>{
  const {standings}=rules.Glance;
  for(let n=8;n<=30;n++){
    const inputs=Array.from({length:n},(_,i)=>({score:100,time:500+i}));
    const ranked=standings(10,inputs);
    assert.equal(ranked[0].score,100);assert.equal(ranked.at(-1).score,10);
    assert.equal(ranked.reduce((sum,x)=>sum+x.units,0),110*n*(n-1));
    for(let i=0;i<n;i++){
      assert.equal(ranked[i].rank,i+1);
      assert.equal(ranked[i].score,Math.round(100*(100-90*i/(n-1)))/100)
    }
    inputs[1].time=inputs[2].time;
    inputs[n-1]=null;
    const tied=standings(10,inputs);
    assert.equal(tied[2].rank,2);assert.equal(tied[3].rank,4);
    assert.equal(tied[2].units*2,ranked[1].units+ranked[2].units);
    assert.equal(tied[n-1].score,0);assert.equal(tied[n-2].units,ranked[n-2].units);
    const one=standings(16,[{score:25,time:12500},...Array(n-1).fill(null)]);
    assert.equal(one[0].score,100);assert(one.slice(1).every(a=>!a.rank&&a.score===0));
    for(const k of [4,7,11])assert(standings(k,inputs.map((_,i)=>({score:70,time:i}))).every(x=>x.rank===1&&x.score===55));
    assert(standings(8,inputs.map(()=>({score:0,time:1}))).every(x=>x.score===0&&x.rank===0))
  }
  const partial=standings(16,[{score:50,time:7000},{score:25,time:500},{score:50,time:6999},...Array(5).fill(null)]);
  assert.deepEqual(partial.slice(0,3).map(x=>x.rank),[2,3,1])
});
test('误差关使用真实误差，作答窗口外的等待不入计时，空白和未接叶为零',()=>{
  const {standings}=rules.Glance;
  const watch=t=>judge({k:11,seed:79},[[t,'go',0]],t);
  const rank=standings(11,[watch(3001),watch(3000),watch(2999),watch(5000),null,null,null,null]);
  assert.deepEqual(rank.map(x=>x.rank),[2,1,2,4,0,0,0,0]);assert.equal(rank[3].score,61.43);
  for(const k of [0,1,15]){
    const valid=standings(k,[{score:100,time:2200,detail:{error:1}},{score:100,time:100,detail:{error:3}},
      {score:0,time:600,detail:{error:28}},{score:100,time:2100,detail:{error:1}},null,null,null,null]);
    assert.deepEqual(valid.map(x=>x.rank),[2,3,4,1,0,0,0,0])
  }
  const cfg={k:0,seed:2137};
  const cup=judge(cfg,[[1700,'go',50]],1700);
  assert.equal(cup.time,500);assert(Number.isInteger(cup.detail.error));
  for(let k=0;k<20;k++){
    const idle=judge({k,seed:2137,round:0},[],30000);
    assert.equal(standings(k,Array(8).fill(idle))[0].score,0,'未操作的关卡 '+k)
  }
});
test('快闪十五关只结算一次房间名次，重连不补分，不再累计剩时',()=>{
 const n=8,r=launch(n,'estimate',n);
 for(let turn=0;turn<15;turn++){
   assert.equal(r.stage,'read');expire(r);
   r.g.answers=r.people.map((_,i)=>({score:i===7?0:100-i,time:800+i,message:'已交卷'}));
   const view=E.view(r,0);assert(!view.times&&!view.lastTimes&&!view.earned);assert(!('score' in view.mine));
   expire(r);
   const v=E.view(r,0);assert.equal(v.total[0],100*(turn+1));assert.equal(v.logs[turn].rank,1);
   if(turn<14){assert(!v.overall);expire(r)}
 }
 const v=E.view(r,0);
 assert.equal(v.stage,'result');assert.equal(v.record[0].score,1500);assert.equal(v.total[7],0);
 assert.deepEqual(v.earned,E.award(v.total).map(E.showPoints));
 assert.equal(v.overall[0].score,100);assert(v.overall.every(row=>row.games===1));
 assert.deepEqual(E.view(E.restore(JSON.parse(JSON.stringify(r))),0).overall,v.overall)
});
test('抢答和猜画的本轮得分即时可见，揭晓、轮转和重连不会重复加分',()=>{
 const r=launch(8,'emoji',8);expire(r);
 go(r,'guess',r.g.puzzle.answer,6);go(r,'guess',r.g.puzzle.answer,2,r.since+500);
 const live=E.view(r,0);assert.deepEqual(live.total,[0,0,2,0,0,0,3,0]);
 assert(!live.logs&&!live.puzzle.answer&&!live.puzzle.why);assert(r.g.total.every(x=>!x));expire(r);
 assert.deepEqual(E.view(r,6).total,live.total);assert(!('why' in E.view(r,0).logs[0]));
 const d=launch(8,'draw',8),artist=d.g.artist,other=(artist+1)%8;
 go(d,'pick',0,artist);go(d,'draft',stroke,artist);go(d,'guess',d.g.word,other,d.since+800);
 const board=E.view(d,(artist+2)%8);assert(!board.word);assert.equal(board.total[artist],6);
 assert(board.total[other]>0);assert(d.g.total.every(v=>v===0));
 expire(d);assert.deepEqual(E.view(d,artist).total,board.total);
 expire(d);assert.deepEqual(E.view(d,other).total,board.total)
});


test('画猜 8～30 人每档严格递增，首三位 30/18/12，第四位起 6，只有一人没猜中时画手拿 36',()=>{
 for(let n=8;n<=30;n++){
   const r=launch(n,'draw',n),a=r.g.artist,order=r.g.order.slice(1);
   r.selected='draw';
   go(r,'pick',0,a);go(r,'draft',stroke,a);
   const word=r.g.word;
   let last=0;
   for(let j=0;j<n-2;j++){
     const i=order[j];go(r,'guess',word,i,r.since+500+j*50);
     const v=E.view(r,a);assert.equal(v.total[i],[30,18,12][j]??6);
     assert(Number.isInteger(v.gain)&&v.gain>last);last=v.gain;
     assert.equal(v.gain,Math.round(36*(j+1)/(n-2)));
     assert.equal(v.guessed,j+1);
     if(j===2)assert.deepEqual(E.view(E.restore(structuredClone(r)),a),v)
   }
   const waiting=order.at(-1),ready=E.view(r,waiting);
   assert.equal(last,36);assert(!ready.word);assert.equal(ready.gain,0);
   const all=E.restore(structuredClone(r));
   go(all,'guess',word,waiting,all.since+2100);
   assert.equal(all.stage,'answer');assert(all.g.total.every(x=>x===0));assert(all.g.logs[0].bonus.every(x=>x===0));
   expire(r);assert.deepEqual(E.view(r,a).total,ready.total);assert.equal(r.g.logs[0].bonus[a],36);
   const totals=r.g.total.slice();
   expire(r);go(r,'pick',0,r.g.artist);expire(r);
   assert.equal(r.g.logs.at(-1).num,0);assert(r.g.logs.at(-1).voided);
   assert.deepEqual(r.g.total,totals);assert.equal(r.end-r.since,2400)
 }
});
test('画猜末轮全中只冲销当前轮，保留此前名次与积分，0 分整局不会给房间发分',()=>{
 const r=launch(8,'draw',8);
 for(let j=0;j<8;j++){
   const a=r.g.artist;go(r,'pick',0,a);go(r,'draft',stroke,a);
   for(const i of r.g.order.filter(i=>i!==a))go(r,'guess',r.g.word,i,r.since+400);
   if(j<7)expire(r)
 }
 const v=E.view(r,0);assert.equal(v.stage,'result');assert(v.total.every(n=>!n));
 assert(v.earned.every(n=>!n));assert(v.logs.every(x=>x.voided));
});
test('冰壶只在开场读说明，20 人打 15 轮，断线恢复不重复记个人分',()=>{
 let r=launch(20,'curl',20);
 assert.equal(r.stage,'iceIntro');assert.equal(r.end-r.since,12000);
 expire(r);
 const sums=Array(20).fill(0);
 for(let turn=0;turn<15;turn++){
   assert.equal(r.stage,'prepare');expire(r);assert.equal(r.end-r.since,8000);
   expire(r);assert.equal(r.stage,'sliding');assert(!E.view(r,0).roundHistory);
   r=E.restore(structuredClone(r));expire(r);
   for(let i=0;i<20;i++){
     const v=E.view(r,i),team=v.ranks.find(x=>x.t===v.color),delta=team.raw/team.n+v.stone/2;
     sums[i]+=delta;
     assert(Math.abs(v.gain-delta)<1e-9);assert(Math.abs(v.total[i]-sums[i])<1e-9);
     assert.equal(!!v.roundHistory,turn===14)
   }
   if(turn<14){assert.equal(r.stage,'rest');assert.equal(r.end-r.since,5000);expire(r)}
 }
 assert.equal(r.stage,'result');assert(r.g.units.every(Number.isSafeInteger));
 assert.deepEqual(E.view(r,0).record.map(x=>x.score),r.g.total)
});

test('投票 24 局不重复，9 道生活题和 3 道分歧题间隔出现，六个选项均可计票',()=>{
  const r=launch(8,'major',8),ids=new Set(),sizes=new Set(),questions=new Set();
  for(let n=0;n<24;n++){
    if(n)go(r,'start','major');
    assert.equal(new Set(r.g.deck.map(c=>c.topic)).size,12);
    let last=-2,count=0;
    for(const [index,c] of r.g.deck.entries()){
      if(c.id>=216){assert(index>0&&index<11&&index-last>1);last=index;count++}
      ids.add(c.id);questions.add(c.parts[0]);
      const opts=c.parts.slice(1);
      assert(opts.every(s=>s.trim())&&new Set(opts).size===opts.length);sizes.add(opts.length);
      assert.equal(r.end-r.since,15000);assert.throws(()=>go(r,'submit',opts.length));
      for(let i=0;i<8;i++)go(r,'submit',opts.length-1,i);
      assert.equal(r.g.logs.at(-1).counts.at(-1),8);expire(r)
    }
    assert.equal(count,3);assert.equal(r.stage,'result')
  }
  assert.equal(ids.size,288);assert.equal(questions.size,288);assert.deepEqual([...sizes].sort(),[4,5,6])
});
