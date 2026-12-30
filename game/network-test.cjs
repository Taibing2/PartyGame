'use strict';
// 本地回环 HTTP + 30 条 SSE。显式模拟请求未到达、响应丢失、流中断。
// 不依赖公网或测试路由。生产入口、限流、Cookie、确认凭证与持久化路径均开启。
const {make}=require('./server.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {setTimeout:wait}=require('node:timers/promises');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const origin='https://party.example';
test('主页、脚本、样式和健康检查支持 HEAD，状态与 GET 一致且没有正文', async t=>{
 const app=make({origin});
 t.after(()=>app.close());
 await new Promise(ok=>app.server.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+app.server.address().port;
 for(const path of ['/','/app.js','/app.css','/health','/missing']){
   const head=await fetch(base+path,{method:'HEAD'}),get=await fetch(base+path);
   assert.equal(head.status,path==='/missing'?404:200);
   assert.equal(head.status,get.status);
   for (const name of ['content-type','content-encoding','vary','cache-control'])
     assert.equal(head.headers.get(name),get.headers.get(name));
   assert.equal(await head.text(),'');
   assert((await get.text()).length>0);
 }
});
test('同机旧房间与局域网预览并行时，两个昵称互不覆盖，退出一边保留另一边',async t=>{
 const instances=[make(),make({preview:true})],urls=[],jar=new Map();
 t.after(async()=>Promise.all(instances.map(app=>app.close())));
 for(const app of instances){
   await new Promise(ok=>app.server.listen(0,'127.0.0.1',ok));
   urls.push('http://127.0.0.1:'+app.server.address().port)
 }
 async function call(i,path='state',body){
   const base=urls[i],cookie=[...jar.values()].join('; ');
   const res=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,origin:base,'content-type':'application/json'},body:JSON.stringify(body)});
   assert.equal(res.status,200);
   const next=res.headers.get('set-cookie')?.split(';')[0];
   if(next)jar.set(next.split('=')[0],next);
   return (await res.json()).me?.nick
 }
 await call(0,'enter',{nick:'昨天'});await call(1,'enter',{nick:'今天'});
 assert.equal(jar.size,2);
 assert.equal(await call(0),'昨天');assert.equal(await call(1),'今天');
 await call(1,'logout',{});assert.equal(await call(1),undefined);assert.equal(await call(0),'昨天')
});
const deadlines=async fn=>{
  for(let i=0;i<150;i++){if(fn())return;await wait(20)}
  assert.fail('没有收到完整同步消息')
};
test('30 个同名席位遇到抖动、丢请求、丢回执、切网和进程重启，保留原房和投票，增量笔画可还原',{timeout:30000},async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ttw-test-'));
 let app,url;
 async function boot(){
   app=make({file:path.join(dir,'qa.sqlite'),origin});
   await new Promise(ok=>app.server.listen(0,'127.0.0.1',ok));
   url='http://127.0.0.1:'+app.server.address().port
 }
 await boot();
 const peers=Array.from({length:30},(_,i)=>({i,cookie:'',events:[],seat:-1}));
 const all=fn=>Promise.all(peers.map(fn));
 function stop(p){p.controller?.abort();p.controller=null}
 t.after(async()=>{peers.forEach(stop);await app.close();fs.rmSync(dir,{recursive:true,force:true})});
 async function call(p,api='state',payload){
   const res=await fetch(url+'/api/'+api,{method:payload?'POST':'GET',headers:{cookie:p.cookie,origin,'content-type':'application/json'},body:payload?JSON.stringify(payload):undefined});
   const cookie=res.headers.get('set-cookie');
   if(cookie){
     assert.match(cookie,/^__Host-taitouwan=.*Secure/);assert.match(cookie,/HttpOnly/);
     p.cookie=cookie.split(';')[0]
   }
   const body=await res.json();
   assert.equal(res.status,200,api+' '+(body.error||''));
   if(body.room){
     if(p.seat>=0)assert.equal(body.room.me,p.seat);
     p.seat=body.room.me;p.r=body.room;p.version=body.version
   }
   return body
 }
 async function stream(p){
   stop(p);
   const controller=p.controller=new AbortController();
   const res=await fetch(url+'/api/live',{headers:{cookie:p.cookie},signal:controller.signal});
   assert.equal(res.headers.get('x-accel-buffering'),'no');assert.equal(res.status,200);
   const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
   p.task=(async()=>{
     let buf='';
     try{
       while(!controller.signal.aborted){
         const {value,done}=await reader.read();if(done)return;
         const frames=(buf+value).split('\n\n');buf=frames.pop();p.events.push(...frames)
       }
     }catch(e){if(!controller.signal.aborted)p.error=e}
   })()
 }
 const host=peers[0],nick='同学';
 await all(async p=>{await wait((p.i*29)%95);await call(p,'enter',{nick})});
 assert.equal(new Set(peers.map(p=>p.cookie)).size,30);
 await call(host,'create',{game:'major',nick});const code=host.r.code;assert.match(code,/^\d{6}$/);
 await all(async p=>{if(p.i){await wait((p.i*37)%121);await call(p,'join',{code,nick});await call(p,'join',{code,nick})}});
 await all(p=>call(p));assert.equal(new Set(peers.map(p=>p.seat)).size,30);
 assert(peers.every(p=>p.r.people.length===30));
 await all(stream);await deadlines(()=>peers.every(p=>p.events.length));
 const act=(p,type,value,extra={})=>call(p,'act',{code,phase:p.r.phase,type,value,...extra});
 const start=async game=>{
   await call(host);
   const {reply}=await act(host,'prepareStart',game,{version:host.version});
   const cmd={code,phase:host.r.phase,op:'start-round-'+game,type:'start',value:game,ticket:reply.ticket};
   await call(host,'act',cmd);await call(host,'act',cmd)
 };
 await start('major');
 await deadlines(()=>peers.every(p=>p.events.some(m=>m.includes('data: '+host.version.split('.')[1]))));
 await all(p=>call(p));
 assert.equal(host.r.end-host.r.since,15000);
 peers.slice(-5).forEach(stop);
 const latencies=[];let drops=0,lost=0;
 await all(async p=>{
   const payload={type:'submit',value:p.i%3===0?1:0,op:'cast-ballot-'+p.i,code,phase:p.r.phase};
   const at=performance.now();
   for(let attempt=0;attempt<2;attempt++){
     await wait(30+(p.i*37+29*attempt)%101);
     if(!attempt&&p.i%10===0){drops++;await wait(130);continue}
     const response=await fetch(url+'/api/act',{method:'POST',headers:{origin,cookie:p.cookie,'content-type':'application/json'},body:JSON.stringify(payload)});
     assert.equal(response.status,200);
     await wait(30+(p.i*71+attempt*37)%101);
     if(!attempt&&p.i%10===1){await response.body.cancel();lost++;continue}
     const ack=await response.json();assert(ack.room.done||ack.room.stage==='answer');break
   }
   latencies.push(performance.now()-at)
 });
 assert.equal(drops,3);assert.equal(lost,3);
 await Promise.all(peers.slice(-5).map(stream));await all(p=>call(p));
 for(const p of peers){
   assert.equal(p.r.code,code);assert.equal(p.r.stage,'answer');assert.equal(p.r.logs.length,1);
   assert.deepEqual(p.r.logs[0].counts.slice(0,2),[20,10]);assert.equal(p.r.total[p.seat],p.i%3===0?0:1)
 }
 t.diagnostic('注入单程 30～130 ms 抖动，丢 3 次请求及 3 次回执，断流重接 5 席，投票响应 P95（含重发） '+Math.round(latencies.sort((a,b)=>a-b)[28])+' ms');
 peers.forEach(stop);await app.close();await boot();await all(p=>call(p));
 for(const p of peers){assert.equal(p.r.code,code);assert.equal(p.r.total[p.seat],p.i%3===0?0:1)}
 await act(host,'lobby');await act(host,'select','draw');await start('draw');
 await all(p=>call(p));const artist=peers.find(p=>p.seat===host.r.artist);
 assert(artist.r.words);assert.equal(peers.filter(p=>p.r.words).length,1);
 await act(artist,'pick',0);await all(p=>call(p));
 await all(async p=>{p.events=[];await stream(p)});
 const watchers=peers.filter(p=>p!==artist);
 const strokes=Array.from({length:36},(_,i)=>({w:7,c:'#fc6422',p:Array.from({length:48},(_,j)=>[i*10,j*5])}));
 const changes=[strokes,strokes.concat([{c:'#221122',w:7,p:[[1,1]]}]),strokes.concat([{c:'#221122',w:7,p:[[1,1],[2,2],[3,3]]}]),strokes,[]];
 let full=0,delta=0;
 for(let j=0;j<changes.length;j++){
   await act(artist,'draft',changes[j],{rev:j+1});
   const pens=p=>p.events.filter(e=>e.startsWith('event: pen'));
   await deadlines(()=>watchers.every(p=>pens(p).length===j+1));
   for(const p of watchers){
     const packet=pens(p)[j],patch=JSON.parse(packet.split('data: ')[1]);
     assert.deepEqual(Object.keys(patch).sort(),['keep','offset','phase','tail','v']);
     assert.equal(p.version,code+'.'+(patch.v-1));
     if(patch.keep)patch.tail[0].p=p.r.lines[patch.offset].p.slice(0,patch.keep).concat(patch.tail[0].p);
     p.r.lines=p.r.lines.slice(0,patch.offset).concat(patch.tail);p.version=code+'.'+patch.v;
     assert.deepEqual(p.r.lines,changes[j]);assert(!p.error);
     full+=Buffer.byteLength(JSON.stringify(p.r.lines));delta+=Buffer.byteLength(packet)
   }
 }
 assert(delta<full*.4);
 t.diagnostic('29 名猜手，底图、加笔、延长、撤销和清空五次更新。画稿整发 '+full+' 字节，增量事件 '+delta+' 字节，不含传输头。')
});


// 使用一次性本机证书验证 TLS 反代。仅测试进程信任该证书，不更改系统设置。
test('HTTPS 反代下 20 位同名访客抢答，断流后通过 HTTP 恢复追答，整局积分只发一次',{timeout:30000},async t=>{
 const {spawnSync}=require('node:child_process'),https=require('node:https'),http=require('node:http');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ttw-tls-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const pair=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-keyout','k.pem','-out','c.pem','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{cwd:dir});
 if(pair.error?.code==='ENOENT'||pair.status!==0&&/addext/.test(String(pair.stderr)))return t.skip('需要支持 -addext 的 OpenSSL');
 assert.equal(pair.status,0,String(pair.stderr));
 const cert=fs.readFileSync(path.join(dir,'c.pem')),key=fs.readFileSync(path.join(dir,'k.pem'));
 let now=Date.now(),app;
 const proxy=https.createServer({cert,key},(req,res)=>{
   const upstream=http.request({hostname:'127.0.0.1',port:app.server.address().port,path:req.url,method:req.method,headers:req.headers},out=>{
     res.writeHead(out.statusCode,out.headers);out.pipe(res)
   });
   upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()});
   res.on('close',()=>upstream.destroy());req.pipe(upstream)
 });
 const listen=s=>new Promise(ok=>s.listen(0,'127.0.0.1',ok));
 await listen(proxy);
 const site='https://127.0.0.1:'+proxy.address().port;
 app=make({origin:site,now:()=>now});await listen(app.server);
 const agent=new https.Agent({ca:cert,keepAlive:true});
 t.after(async()=>{agent.destroy();await app.close();await new Promise(ok=>{proxy.close(ok);proxy.closeAllConnections()})});
 const peers=Array.from({length:20},()=>({cookie:''})),host=peers[0];
 function request(p,path='state',data){
   return new Promise((ok,fail)=>{
     const req=https.request(site+'/api/'+path,{agent,headers:{origin:site,cookie:p.cookie,'content-type':'application/json'},method:data?'POST':'GET'},res=>{
       if(res.headers['set-cookie'])p.cookie=res.headers['set-cookie'][0].split(';')[0];
       if(path==='live'){
         res.once('data',buf=>{ok(String(buf));res.destroy()});return
       }
       let body='';res.on('data',chunk=>body+=chunk);res.setEncoding('utf8');
       res.on('end',()=>{
         if(res.statusCode!==200)return fail(Error(path+' '+res.statusCode+' '+body.slice(0,150)));
         const parsed=JSON.parse(body);
         if(parsed.room)p.r=parsed.room;
         ok(parsed)
       })
     });
     req.on('error',fail);req.end(data?JSON.stringify(data):undefined)
   })
 }
 const all=fn=>Promise.all(peers.map(fn)),sync=()=>all(p=>request(p));
 const nick='本班同学';
 await all(p=>request(p,'enter',{nick}));await request(host,'create',{nick,game:'emoji'});
 const code=host.r.code;
 await Promise.all(peers.slice(1).map(p=>request(p,'join',{nick,code})));
 const {version}=await request(host);
 const phase=host.r.phase;
 const {reply}=await request(host,'act',{type:'prepareStart',phase,code,version,value:'emoji'});
 await request(host,'act',{type:'start',phase,code,value:'emoji',ticket:reply.ticket});
 assert.match(await request(peers[1],'live'),/data: /);
 const deck=require('./riddles.cjs').groups.flat(2);
 const next=async()=>{now=host.r.end+1;app.pulse();await sync()};
 await next();
 for(let i=0;i<18;i++){
   assert.equal(host.r.stage,'emoji');
   const key=host.r.puzzle.icons.join(''),word=deck.find(q=>q.icons.join('')===key).answer;
   assert(!host.r.puzzle.category&&!host.r.puzzle.len);
   now+=2000;
   await all(p=>request(p,'act',{type:'guess',code,phase:p.r.phase,value:word}));
   await sync();
   assert.equal(peers.filter(p=>p.r.gain===3).length,1);assert.equal(peers.filter(p=>p.r.gain===2).length,1);assert.equal(peers.filter(p=>p.r.gain===1).length,18);
   assert(peers.every(p=>p.r.end===now+4000&&p.r.puzzle.category));
   await next();if(i<17)await next()
 }
 await sync();await sync();
 assert(peers.every(p=>p.r.stage==='result'&&p.r.logs.length===18&&p.r.overall[p.r.me].games===1));
 assert.equal(host.r.total.reduce((n,x)=>n+x,0),18*23)
});
