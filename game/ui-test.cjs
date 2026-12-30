'use strict';
// 可选 UI 集成测试。jsdom 25 与 @napi-rs/canvas 只供开发使用。
// 脚本连接独立的临时 HTTP 服务，控制时钟，断言实际 DOM 按钮、画板与房间阶段。
const {JSDOM,VirtualConsole}=require('jsdom'),{Path2D,createCanvas}=require('@napi-rs/canvas');
const {make}=require('./server.cjs'),{rules,js,local}=require('./shared.cjs'),{judge}=require('./judge.cjs');
const assert=require('node:assert/strict'),{test}=require('node:test');
function mount(base,setTime){
  let cookie='',now=0,raf=0,errors=[];
  const vc=new VirtualConsole(),frames=new Map(),cs=new WeakMap();
  vc.on('jsdomError',e=>errors.push(e.detail?.stack||e.message));vc.on('error',e=>errors.push(String(e.stack||e)));
  const dom=new JSDOM(local('index.html'),{runScripts:'outside-only',url:base,virtualConsole:vc,pretendToBeVisual:true});
  const w=dom.window,d=w.document,q=s=>d.querySelector(s);
  w.requestAnimationFrame=f=>{frames.set(++raf,f);return raf};w.cancelAnimationFrame=i=>frames.delete(i);
  w.Date.now=()=>1700000000000+now;w.performance.now=()=>now;
  w.Path2D=Path2D;w.HTMLElement.prototype.scrollIntoView=w.scrollTo=w.scrollBy=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(v){this.open=false;this.returnValue=v;this.onclose?.()};
  w.HTMLCanvasElement.prototype.getContext=function(){
    const c=cs.get(this);if(!c||c.width!==this.width||c.height!==this.height)cs.set(this,createCanvas(this.width,this.height));
    return cs.get(this).getContext('2d')
  };
  w.HTMLCanvasElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width:300,height:210});
  w.fetch=async(path,a)=>{
    const res=await fetch(base+path,{...a,headers:{cookie,...a.headers},signal:null});
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
    if(!res.ok)errors.push(path+' '+await res.clone().text());
    return res
  };
  w.structuredClone=structuredClone;
  const client=js;
  w.eval(client.replace('heartbeat();\n','')+`;window.harness={poll,close:cleanup,receive,get r(){return r},get waiting(){return reading||pending},startFlash}`);
  const h=w.harness;
  function tick(time){
    now+=time;setTime(now);const c=[...frames.values()];frames.clear();
    for(const f of c)f(now);
    assert.deepEqual(errors,[])
  }
  const click=sel=>{const el=q(sel);assert(el,sel+' 缺失 '+q('#app').textContent.slice(0,130));assert(!el.disabled,sel+' 禁用');el.click()};
  const input=(s,value)=>{const el=q(s);assert(el,s+' 缺失');el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
  const fire=async()=>{
    await new Promise(ok=>setImmediate(ok));
    for(let i=0;h.waiting&&i<500;i++)await new Promise(ok=>setTimeout(ok,4));
    tick(0);assert(!h.waiting)
  };
  const tap=async s=>{click(s);await fire()};
  const room=k=>tap('[data-room="'+k+'"]'),press=k=>tap('[data-act="'+k+'"]');
  const sync=async ms=>{tick(ms);await h.poll(true);await fire()};
  return {w,h,q,tick,fire,tap,press,room,sync,input,errors,close(){h.close();w.close()}}
}
test('实际前端通过 HTTP 注册、创房、调整补位、逐个进入八款到结果，含画布和回放',async t=>{
  let current=0;
  const s=make({now:()=>1700000000000+current,test:true});await new Promise(ok=>s.server.listen(0,'127.0.0.1',ok));
  const u=mount('http://127.0.0.1:'+s.server.address().port,x=>current=x);
  t.after(async()=>{u.close();await s.close()});
  await u.sync(0);
  await u.room('auth:register');u.input('[name=name]','同学小陈');u.input('[name=nick]','老陈');u.input('[name=pass]','test-room-demo');await u.tap('#account button');
  await u.room('create:emoji');await u.room('fill');assert.equal(u.h.r.people.length,20);
  assert(u.q('#overall'));assert.equal(u.q('#switcher').nextElementSibling.id,'overall');
  await u.tap('[data-size="30"]');assert(u.q('[data-adjust="1"]').disabled);
  await u.tap('[data-adjust="-1"]');assert.equal(u.q('#targetSize').textContent,'29 人');
  await u.tap('[data-size="8"]');assert(u.q('[data-adjust="-1"]').disabled);await u.room('fill');
  assert.equal(u.h.r.people.length,8);
  await allGames(u);
  await u.room('leave');await u.room('logout');assert(u.q('#join'));assert.deepEqual(u.errors,[])
});
async function allGames(u){
  const {w,h,q,tick,fire,tap,press,room,sync,input}=u;
  const launchGame=async id=>{
    if(h.r.selected!==id)await room('select:'+id);
    await room('start:'+id);
      assert(q('dialog').open);assert.equal(h.r.stage,'lobby');
      q('dialog').close('yes');await fire()
    assert.equal(h.r.id,id);
    const scored=!['chain','orange'].includes(id);
    assert.equal(!!q('#liveBoard'),scored,id);
    if(scored){assert.match(q('#liveBoard').textContent,/本局前三/);assert.equal(q('#liveBoard .rank-row.me b:last-child').textContent.trim(),id==='curl'?'0.00 分':'0 分')}
  };
  const back=async()=>{assert.equal(h.r.stage,'result');await room('back');assert.equal(h.r.stage,'lobby')};
  const sketch=()=>{
    const cv=q('.pad canvas');assert(cv);
    for(const [j,k]of ['pointerdown','pointermove','pointerup'].entries()){
      cv['on'+k]({clientX:50+j*32,clientY:50+j*33,pointerId:1,type:k,button:0,preventDefault(){}})
    }
  };
  for(const id of ['emoji','lunch']){
    await launchGame(id);let guard=0;
    while(h.r.stage!=='result'&&++guard<45){
      if(q('[data-act="pickLine:0"]')){await press('pickLine:0');assert.equal(q('[data-act="pickLine:0"]').getAttribute('aria-pressed'),'true')}
      if(h.r.stage==='emoji'&&q('#riddleForm')){
        const puzzle=require('./riddles.cjs').groups.flat(2).find(x=>x.icons.join()===h.r.puzzle.icons.join());
        input('#riddleForm input',puzzle.answer);await tap('#riddleForm button');assert.equal(h.r.gain,3)
      }
      await sync(h.r.end-w.Date.now()+1)
    }
    assert.equal(h.r.logs.length,id==='lunch'?3:18);assert(q('#overall'));await back()
  }
  await launchGame('curl');
  assert.equal(h.r.stage,'iceIntro');assert.match(q('.ice-formula').textContent,/7 分/);assert.equal(w.document.querySelectorAll('.sample-shots svg').length,3);await sync(12001);
  for(let i=0;i<15;i++){
    await sync(3001);assert(!h.r.locked);
    await press('ring:1');await press('lock');await sync(80);assert(h.r.locked);await sync(8100);
    assert.equal(h.r.stage,'sliding');assert(!q('[data-act=pause]'));tick(960);await sync(1840);
    if(i<14){assert.equal(h.r.stage,'rest');assert(q('.ice-breakdown'));assert(!q('[data-act=pause]'));await sync(5001)}
  }
  assert.equal(w.document.querySelectorAll('.one-round').length,15);
  await press('review:0');await press('table:1');assert.equal(q('#tableName').textContent,'第 1 轮');await press('slow');tick(3500);await back();
  await launchGame('orange');await press('costume');await press('ink');sketch();
  const count=h.r.hand.length;
  for(let j=0;j<count;j++)await press('done');
  assert(h.r.movie.some(f=>f.who===0&&f.book.lines.length>0));
  tick(6655);await press('mine');assert(q('#where.ownframe').textContent.includes('老陈'));assert.equal(w.document.querySelectorAll('.film-track i').length,count);await press('pause');await back();
  await launchGame('major');
  for(let i=0;i<12;i++){
    const j=h.r.card.parts.length-2;
    assert.equal(q('[data-act="choose:'+j+'"] .letter').textContent,'ABCDEF'[j]);
    await press('choose:'+j);await room('next')
  }await back();
  await launchGame('chain');
  for(let i=0;i<5;i++){
    if(i%2)sketch();else input('#slip','苹果追着小船');
    await press('send')
  }
  await press('all');await press('find');assert.equal(q('#surface .pill').textContent,'我');assert.equal(w.document.querySelectorAll('#surface canvas').length,2);await back();
  await launchGame('draw');
  const seats=h.r.people.length;
  for(let i=0;i<seats;i++){
    if(h.r.artist===0){await press('pick:0');sketch();await sync(500);await press('end')}
    else{
      await sync(1600);await sync(1100);input('#typeGuess input','没猜到');await tap('#typeGuess button');await sync(120100)
    }
    assert(['answer','result'].includes(h.r.stage));
    await press('again');tick(800);if(i+1<seats){assert(!q('[data-room=next]'));await sync(h.r.end-w.Date.now()+1)}
  }
  await back();await launchGame('estimate');
  for(let j=0;j<15;j++){
    assert.equal(h.r.stage,'read');await sync(5000);assert.equal(h.r.stage,'flash');
    for(let i=0;h.r.stage==='flash'&&i<40;i++){tick(500);await fire()}
    assert.equal(h.r.stage,j===14?'result':'answer');
    if(j<14){
      if(![8,11,18].includes(h.r.k))assert(q('.flash-echo #arena')?.inert,'缺少第 '+h.r.k+' 关答案图');
      await sync(4001);assert.equal(q('.flash-echo #arena'),null)
    }
  }
  await back();assert.deepEqual(u.errors,[])
}
test('快闪 20 关真实 DOM 点击记录可由服务端复算',()=>{
  const u=mount('http://localhost',()=>{}),{h,w,q,tick}=u;
  try{
    for(let k=0;k<20;k++){
      const cfg={k,seed:2137,round:0,ascending:true};
      const game=h.startFlash({...cfg,q,document:w.document,show:text=>q('#app').innerHTML=text});
      let ms=0;
      while(!game.result&&ms<22000){
        tick(137);ms+=137;game.advance(ms);if(game.result)break;
        const action=q('#app button[data-act=go]:not(:disabled)')||q('#app button[data-act^="tap:"]:not(:disabled)');
        if(k===15&&q('input')){q('input').value='6';q('input').oninput()}
        if(action){const [method,val]=action.dataset.act.split(':');game.send(method,method==='go'?+(q('input')?.value||0):+val)}
      }
      const result=judge(cfg,game.events,ms);
      assert.deepEqual(result,JSON.parse(JSON.stringify(game.result)),'第 '+k+' 关')
    }
  }finally{u.close()}
});


test('名称入口保留输入，丢失 Cookie 和错误转发都明确提示，恢复后可正常建房',async t=>{
  const s=make({test:true});
  await new Promise(ok=>s.server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+s.server.address().port,u=mount(base,()=>{});
  t.after(async()=>{u.close();await s.close()});
  await u.sync(0);const original=u.w.fetch;
  assert(u.q('[name=nick]'));assert(!u.q('[name=pass]'));
  u.input('[name=nick]','  ');await u.room('create:emoji');assert.match(u.q('#entryError').textContent,/名称/);
  u.input('[name=nick]','小齐');
  u.w.fetch=(path,init)=>fetch(base+path,{...init,signal:null});
  await u.room('create:emoji');assert.match(u.q('#entryError').textContent,/Cookie/);
  assert.equal(u.q('[name=nick]').value,'小齐');
  u.w.fetch=(path,init)=>path==='/api/enter'?Promise.resolve(new Response('<html></html>',{headers:{'content-type':'text/html'}})):original(path,init);
  await u.room('create:emoji');assert.match(u.q('#entryError').textContent,/转发/);
  u.w.fetch=original;
  await u.room('create:emoji');assert.equal(u.h.r.people[0].nick,'小齐');
});


test('双手机输入第六位直达，取消开局、名单变化、切换游戏、追答保留输入、成绩同步',async t=>{
  let current=0;
  const s=make({test:true,now:()=>1700000000000+current});
  await new Promise(ok=>s.server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+s.server.address().port;
  const [a,b]=[1,2].map(()=>mount(base,x=>current=x));
  t.after(async()=>{a.close();b.close();await s.close()});
  const sync=async ms=>{await a.sync(ms);await b.sync(ms)};
  await sync(0);a.input('[name=nick]','同学甲');await a.room('create:emoji');
  const code=a.h.r.code;assert(a.q('.launch').disabled);
  await a.room('fill');await a.room('start:emoji');
  assert(a.q('dialog').open);assert.match(a.q('#question').textContent,/19 位 AI/);
  a.q('dialog').close('cancel');await a.fire();assert.equal(a.h.r.stage,'lobby');
  await a.room('start:emoji');assert(a.q('dialog').open);
  b.input('[name=nick]','同学甲');b.input('[name=code]',code.slice(0,5));await b.fire();assert(!b.h.r);
  b.input('[name=code]',code.replace(/\d/g,x=>String.fromCharCode(65296+(+x))));await b.fire();
  assert.equal(b.h.r.code,code);assert.equal(b.h.r.me,1);assert(!b.q('.launch'));
  await a.sync(0);assert(!a.q('dialog').open);assert.equal(a.h.r.stage,'lobby');
  assert.match(a.q('.seats').textContent,/同学甲 · 2号/);
  await a.sync(26000);assert(a.q('.seat.away .seat-signal.absent'));
  assert(!a.q('#app').textContent.includes('离线'));await b.sync(26000);await a.sync(0);
  assert(!a.q('.seat.away'));
  await a.room('select:major');await b.sync(0);
  assert.equal(b.h.r.selected,'major');assert.match(b.q('.chosen-game').textContent,/排挤小团体/);
  await a.room('select:emoji');await a.room('start:emoji');
  assert.match(a.q('#question').textContent,/2 位同学/);a.q('dialog').close('yes');await a.fire();
  await b.sync(0);assert.equal(b.h.r.stage,'emojiReady');
  await sync(4001);
  const input=b.q('#riddleForm input');
  const answer=require('./riddles.cjs').groups.flat(2).find(p=>p.icons.join('')===a.h.r.puzzle.icons.join('')).answer;
  b.input('#riddleForm input','还在打字');
  assert(!b.q('#puzzleLabel').textContent);assert.equal(b.q('#clue').textContent,'');
  assert(!b.q('#surface').textContent.includes('留意'));
  await sync(8001);assert.equal(b.q('#riddleForm input'),input);assert(b.h.r.puzzle.hint);
  a.input('#riddleForm input',answer);await a.tap('#riddleForm button');await b.sync(0);
  assert.equal(a.h.r.gain,3);assert.match(b.q('#race').textContent,/2 分/);
  assert.match(a.q('#liveBoard .my-score').textContent,/3 分/);
  assert.match(b.q('#liveBoard .rank-row').textContent,/3 分/);
  assert.match(b.q('#liveBoard .my-score').textContent,/0 分/);
  assert.equal(b.q('#riddleForm input'),input);assert.equal(input.value,'还在打字');
  b.input('#riddleForm input',answer);await b.tap('#riddleForm button');
  assert.equal(b.h.r.gain,2);await sync(3999);assert.equal(b.h.r.stage,'emoji');await sync(1);assert.equal(b.h.r.stage,'emojiShow');
  assert.equal(a.h.r.total[0],3);assert.equal(a.h.r.total[1],2);
  assert(!a.q('.answer-key p'));assert.match(b.q('#liveBoard .my-score').textContent,/2 分/);
  while(a.h.r.stage!=='result')await sync(a.h.r.end-a.w.Date.now()+1);
  for(const p of [a,b]){
    assert.match(p.q('#overall').textContent,/房间总榜/);assert.match(p.q('.credit-split').textContent,/Emoji 猜词 · 1 局/);assert.match(p.q('.result-credit').textContent,/总榜/);
    assert.equal(p.h.r.overall[p.h.r.me].games,1)
  }
  await a.room('start:emoji');assert(a.q('dialog').open);a.q('dialog').close('cancel');
  await a.room('switch');assert(a.q('#switcher').open);await a.room('select:curl');await b.sync(0);assert(!a.q('#switcher').open);
  assert.equal(b.h.r.code,code);assert.equal(b.h.r.selected,'curl');
  assert.equal(b.h.r.records.emoji[1].score,2);assert(b.q('#overall'));
  assert(!b.q('#switcher'));assert.equal(b.q('.room-sheet').nextElementSibling.id,'overall');
  assert.equal(a.q('#switcher').nextElementSibling.id,'overall');
  for(const p of [a,b])assert(p.q('#overall .my-score').textContent.includes(p.h.r.overall[p.h.r.me].score+' 分'));
  await b.room('leave');assert.equal(b.q('[name=nick]').value,'同学甲');
  b.input('[name=nick]','老同学');b.input('[name=code]',code);await b.fire();
  assert.equal(b.h.r.people[b.h.r.me].nick,'老同学');
  assert.equal(b.h.r.records.emoji[b.h.r.me].score,2)
});

test('实际客户端遇到断线、回执丢失和 502 会重试，同一选票只计一次，恢复原名和座位',async t=>{
  let current=0;
  const s=make({now:()=>1700000000000+current});
  await new Promise(ok=>s.server.listen(0,'127.0.0.1',ok));
  const u=mount('http://127.0.0.1:'+s.server.address().port,x=>current=x);
  t.after(async()=>{u.close();await s.close()});
  const raw=u.w.fetch;
  let failEnter=true,firstSubmit=true,missingStart=true,down=false;
  u.w.fetch=async(p,opt)=>{
    if(down)throw new TypeError('offline');
    if(p==='/api/enter'&&failEnter){failEnter=false;return new Response('gateway',{status:502})}
    const a=JSON.parse(opt.body||'{}');
    if(a.type==='submit'&&firstSubmit){firstSubmit=false;throw new TypeError('missing uplink')}
    const res=await raw(p,opt);
    if(a.type==='start'&&missingStart){missingStart=false;await res.json();throw new TypeError('lost response')}
    return res
  };
  await u.sync(0);u.input('[name=nick]','重连同学');await u.room('create:major');const code=u.h.r.code;
  await u.room('fill');await u.room('start:major');u.q('dialog').close('yes');await u.fire();
  assert.equal(u.h.r.stage,'choose');assert(!missingStart);
  await u.press('choose:0');assert.equal(u.h.r.stage,'answer');assert(!firstSubmit);
  assert.equal(u.h.r.logs.length,1);assert.equal(u.h.r.logs[0].counts.reduce((a,b)=>a+b),20);
  down=true;await u.sync(5200);await u.sync(1000);
  assert.equal(u.h.r.stage,'answer');down=false;
  u.w.dispatchEvent(new u.w.Event('online'));await u.fire();
  assert.equal(u.h.r.stage,'choose');assert.equal(u.h.r.round,1);
  assert.equal(u.h.r.me,0);assert.equal(u.h.r.code,code);assert.equal(u.h.r.people[0].nick,'重连同学');
  await u.room('back');u.q('dialog').close('yes');await u.fire();
  await u.room('select:lunch');await u.room('start:lunch');u.q('dialog').close('yes');await u.fire();
  assert.equal(u.h.r.stage,'lineup');
  down=true;await u.press('pickLine:3');down=false;
  u.w.dispatchEvent(new u.w.Event('online'));await u.fire();await u.sync(1000);
  assert.equal(u.h.r.choice,3);
  down=true;await u.press('pickLine:1');down=false;
  await u.sync(7100);assert.equal(u.h.r.stage,'requeue');assert.equal(u.h.r.first,3);assert.equal(u.h.r.choice,3)

});


test('同房补位的触控反馈限频，减少动态时禁振，暗选时只回显自己的答案',async t=>{
  let current=0;
  const s=make({test:true,now:()=>1700000000000+current});
  await new Promise(ok=>s.server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+s.server.address().port;
  const [a,b]=[0,1].map(()=>mount(base,x=>current=x));
  t.after(async()=>{a.close();b.close();await s.close()});
  await a.sync(0);await b.sync(0);
  a.input('[name=nick]','同班同学');await a.room('create:major');
  b.input('[name=nick]','同班同学');b.input('[name=code]',a.h.r.code);await b.fire();await a.sync(0);
  const pulses=[];a.w.navigator.vibrate=p=>{pulses.push(p);return true};
  a.w.matchMedia=()=>({matches:false});
  await a.sync(150);await a.tap('[data-size="12"]');await a.tap('[data-adjust="1"]');
  assert.equal(pulses.length,1);assert.equal(a.q('#targetSize').textContent,'13 人');
  assert.match(a.q('#botCount').textContent,/2 位同学 ＋ 11 位 AI/);
  a.w.matchMedia=()=>({matches:true});
  await a.sync(300);await a.tap('[data-size="8"]');await a.room('fill');assert.equal(pulses.length,1);
  await a.room('start:major');a.q('dialog').close('yes');await a.fire();await b.sync(450);
  await a.press('choose:0');await b.sync(0);
  assert.equal(a.q('.sent-state h2').textContent,a.h.r.card.parts[1]);assert.equal(b.h.r.choice,-1);
  assert.equal(b.q('.sent-state'),null);
  assert.equal(a.q('#liveBoard .rank-row.me b:last-child').textContent.trim(),'0 分');
  await b.press('choose:1');await a.sync(0);
  assert.equal(a.h.r.stage,'answer');assert.deepEqual(a.h.r.total,b.h.r.total);
  assert.equal(a.q('#liveBoard .rank-row.me b:last-child').textContent.trim(),a.h.r.total[0]+' 分');
  assert.equal(pulses.length,1)
});
test('并列与前三之外的玩家始终看见本人，仅更新榜单不重建输入框',async t=>{
 const s=make({test:true,now:()=>1700000000000});
 await new Promise(ok=>s.server.listen(0,'127.0.0.1',ok));
 const u=mount('http://127.0.0.1:'+s.server.address().port,()=>{});
 t.after(async()=>{u.close();await s.close()});await u.sync(0);
 const room={code:'129785',phase:9,me:7,host:0,stage:'emoji',id:'emoji',round:3,rounds:18,
   people:Array.from({length:8},(_,i)=>({bot:i!==7,nick:'小鱼'})),since:1700000000000,end:1700000018000,
   first:null,puzzle:{icons:['🍃','🍂']},total:[7,7,5,4,2,2,1,0]};
 const render=v=>u.h.receive({me:{nick:'小鱼'},room:structuredClone(room),version:'129785.'+v});
 render(1);const control=u.q('#riddleForm input');control.focus();u.input('#riddleForm input','秋');
 const seats=()=>Array.from(u.w.document.querySelectorAll('#liveBoard .rank-row'),el=>el.dataset.rank);
 assert.deepEqual(seats(),['1','1','3','8']);assert(!u.q('#clue').textContent);
 room.total[2]+=3;room.first=2;room.puzzle.hint='叶子掉下来的季节';render(2);
 assert.deepEqual(seats(),['1','2','2','8']);assert.equal(u.w.document.activeElement,control);assert.equal(control.value,'秋');
 assert.equal(u.q('#clue').textContent,room.puzzle.hint);
 room.total[7]=9;render(3);assert.deepEqual(seats(),['1','2','3']);
 assert.equal(u.w.document.querySelectorAll('#liveBoard .me').length,1);
 assert.match(u.q('#liveBoard .my-score').textContent,/9 分/)
});
