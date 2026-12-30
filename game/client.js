const practice=null;
const $=s=>document.querySelector(s),ui=$('#app'),nav=$('#status'),root=$('#party-seven'),toast=$('#toast');
const codeInLink=new URL(location.href).searchParams.get('room')||'';
let inviteCode=/^[1-9]\d{5}$/.test(codeInLink)?codeInLink:'';
const q=s=>ui.querySelector(s),all=s=>Array.from(ui.querySelectorAll(s)),btn=gbutton;
const act=(id,s,c='')=>`<button class="game-btn ${c}" type="button" data-room="${id}">${s}</button>`;
const nick=i=>esc(label(i));
Object.assign(icons,{
 group:'M15 20v-1a6 5 0 0 0-12 0v1 M9 4a3.6 3.6 0 1 0 0 7.2A3.6 3.6 0 0 0 9 4 M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6',
 ticket:'M4 5h16q1 0 1 1v3a3 3 0 0 0 0 6v3q0 1-1 1H4q-1 0-1-1v-3a3 3 0 0 0 0-6V6q0-1 1-1M15 5v2m0 4v2m0 4v2',
 copy:'M9 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM3 15V5q0-2 2-2h10',
 cup:'M6 3h12v6a6 6 0 1 1-12 0V3ZM6 5H2v2q0 5 5 5M18 5h4v2q0 5-5 5M12 15v5m-5 1h10',
 swap:'M3 8h17l-4-4m5 12H4l4 4',
 aim:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
 arrow:'M4 12h16m-7-7 7 7-7 7'
});
const getName=id=>catalog.find(c=>c[0]===id)?.[1];
const clockBadge=()=>`<b class="time">${icon('clock')}<span id="clock"></span></b>`;
let user=null,r=null,canTake=false,version='',offset=0,live=null,online='',generation=0;
let revision=0,pending=0,reading=false,backlog=false,offline=false,job=Promise.resolve(),serial=0,toastId;
let lastTap=null,lastBoard=null;
const reduced=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let lastPulse=-Infinity;
function buzzOnce(pattern){
 if(reduced()||document.hidden||typeof navigator.vibrate!=='function')return;
 const at=performance.now();
 if(at-lastPulse<100)return;
 try{navigator.vibrate(pattern);lastPulse=at}catch{}
}
const requests=new Set();
let rootKey='',refreshPart=()=>{},dispose=()=>{},animation=0,expiry=0,dirty=0,flush=null;
let target=20,targetRoom='',authMode='enter',invite=false;
if(window.visualViewport){
 const fit=()=>root.style.setProperty('--visible-height',Math.round(window.visualViewport.height)+'px');
 fit();window.visualViewport.addEventListener('resize',fit)
}
const now=()=>Date.now()+offset;
function notify(s,ms=2900){
  clearTimeout(toastId);toast.hidden=!s;toast.textContent=s;
  if(ms)toastId=setTimeout(()=>toast.hidden=true,ms)
}
function ask(msg,yes,game=''){
  $('#ask').classList.toggle('confirm-game',!!game);
  $('#ask [value=yes]').textContent=game?'确认开始':'确定';
  $('#ask [value=cancel]').textContent=game?'再等等':'取消';
  $('#confirmTitle').hidden=!game;$('#confirmTitle').textContent=game;
  const d=$('#ask');$('#question').textContent=msg;d.returnValue='';
  d.onclose=()=>{if(d.returnValue==='yes')yes()};d.showModal()
}
function stop(){cancelAnimationFrame(animation);serial++}
function loop(fn){
  stop();const id=serial;
  function step(t){if(id===serial&&fn(t)!==false&&id===serial)animation=requestAnimationFrame(step)}
  animation=requestAnimationFrame(step)
}
function cleanup(){
  clearInterval(expiry);clearTimeout(dirty);dirty=0;flush=null;
  dispose();stop();dispose=refreshPart=()=>{};ui.onclick=null;
  if($('#ask').open)$('#ask').close()
}
// 只抽稀过长的线段，保留短笔、端点和每笔的颜色。
function packInk(lines,cap=5200){
 const size=lines.reduce((n,l)=>n+l.p.length,0);
 if(size<=cap)return lines;
 const keep=lines.reduce((n,l)=>n+Math.min(2,l.p.length),0),ratio=Math.max(0,(cap-keep)/(size-keep));
 return lines.map(({c,w,p})=>{
   if(p.length<=2)return {c,w,p};
   const n=2+Math.floor((p.length-2)*ratio);
   return {c,w,p:seq(n,i=>p[Math.round(i*(p.length-1)/(n-1))])}
 })
}
function queueDraft(read,delay=300,type='draft',meta=()=>({})){
  flush=(leaving=false)=>{
    clearTimeout(dirty);dirty=0;flush=null;
    if(!r||(r.end&&now()>=r.end)||r.done&&r.stage!=='aim'&&r.stage!=='paint')return;
    if(practice&&leaving===true){
      try{practice.api('act',{type,value:read(),code:r.code,phase:r.phase,rev:++revision,...meta()})}catch{}
      return
    }
    send(type,read(),null,{...meta(),...(leaving===true?{leaving:true}:{})})
  };
  if(r?.end&&r.end-now()<700)delay=Math.min(delay,45);
  if(!dirty)dirty=setTimeout(function sendLatest(){
    if(pending){dirty=setTimeout(sendLatest,65);return}
    flush?.()
  },delay)
}
function submit(value){
  clearTimeout(dirty);dirty=0;flush=null;
  return send('submit',value)
}
let reopenAt=0,refreshAll=false,lastSync=0,poorLink=0,unsent=null;
const samples=[];
function closeStream(){
  live?.close();live=null;online=''
}
function syncStream(){
  if(practice)return;
  const code=r?.code||'';
  if(code===online&&live?.readyState!==2)return;
  closeStream();
  if(!code||document.hidden||!window.EventSource||Date.now()<reopenAt)return;
  online=code;
  const stream=live=new EventSource('/api/live');
  stream.onmessage=e=>{if(live===stream&&version!==code+'.'+e.data)poll()};
  stream.onerror=()=>{
    if(live!==stream)return;
    if(stream.readyState===2){closeStream();reopenAt=Date.now()+2500}
    if(!document.hidden)poll()
  };
  stream.addEventListener('pen',e=>{
    if(live!==stream||document.hidden)return;
    let p;try{p=JSON.parse(e.data)}catch{return poll(true)}
    if(version===code+'.'+p.v)return;
    if(!pending&&!reading&&r?.code===code&&r.stage==='paint'&&r.phase===p.phase&&
      version===code+'.'+(p.v-1)&&p.offset<=r.lines.length&&r.artist!==r.me){
      if(p.keep){
        const stroke=r.lines[p.offset];
        if(!stroke||stroke.p.length<p.keep||!p.tail[0])return poll(true);
        p.tail[0].p=stroke.p.slice(0,p.keep).concat(p.tail[0].p)
      }
      r.lines=r.lines.slice(0,p.offset).concat(p.tail);
      version=code+'.'+p.v;refreshPart()
    }else poll()
  })
}
function adjustTime(t0,at){
  const end=Date.now(),delay=end-t0;
  if(delay<0||delay>3500)return;
  const delta=at-(t0+end)/2;
  if(end-lastSync>15000||Math.abs(delta-offset)>3000)samples.length=0;
  lastSync=end;samples.push({delay,delta});if(samples.length>8)samples.shift();
  offset=samples.reduce((a,b)=>a.delay<b.delay?a:b).delta
}
async function api(path,data){
  if(practice)return practice.api(path,data);
  const act=path==='act'&&['start','pick','draft','aim','submit','guess','choose','select'].includes(data.type);
  const retry=act||path==='create'||path==='join'||path==='enter'||path==='state';
  if(act&&!data.op)data.op=Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
  const encoded=data?JSON.stringify(data):undefined;
  const timeout=['login','register'].includes(path)?105000:act?(['draft','aim'].includes(data.type)?1600:2700):!data?3200:8000;
  for(let attempt=0;;attempt++){
    const t0=Date.now(),controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const response=await fetch('/api/'+path,{method:data?'POST':'GET',body:encoded,
        keepalive:!!data?.leaving&&encoded.length<21000,cache:'no-store',credentials:'same-origin',headers:data?{'Content-Type':'application/json'}:{},signal:controller.signal});
      if([502,503,504].includes(response.status))throw new TypeError('暂时无法连接房间');
      if(!response.headers.get('content-type')?.includes('application/json'))throw Error('房间服务暂时不可用，请检查服务器转发配置');
      const v=await response.json();
      if(v.at)adjustTime(t0,v.at);
      if(!response.ok){if(response.status===401)receive({me:null,invite:v.invite});throw Error(v.error||'请稍后再试')}
      return v
    }catch(e){
      // 提交的回执可能在路上丢失。只重发原阶段、原操作，服务器按操作编号去重。
      if(!retry||attempt>=1||!['TypeError','AbortError','SyntaxError','NetworkError'].includes(e.name))throw e;
    }finally{clearTimeout(timer)}
    await new Promise(resolve=>setTimeout(resolve,110+Math.random()*120))
  }
}
function receive(v){
  poorLink=0;if(offline){offline=false;notify('已重新连接')}
  if(v.ack)return;
  if(v.same){if(canTake!==v.canTake){canTake=v.canTake;renderNav()}return}
  if(!v.me&&'invite' in v)invite=v.invite;
  if(r?.code!==v.room?.code||r?.phase!==v.room?.phase)revision=0;
  revision=Math.max(revision,v.room?.rev||0);
  const previous=r;
  const versionChanged=v.version!==version;
  const switched=r?.code===v.room?.code&&r?.selected!==v.room?.selected;
  user=v.me||null;r=v.room||null;canTake=v.canTake;version=v.version||'';
  roster=r?r.people.map((p,i)=>p.nick+(r.people.some((other,j)=>j!==i&&other.nick===p.nick)?' · '+(i+1)+'号':'')):[];
  syncStream();practice?.describe();
  if(!practice&&window.parent!==window){
    window.parent.postMessage({event:'desk.room',stage:r?.stage||'entry',id:r?.id||r?.selected},location.origin)
  }
  if(r&&!practice&&inviteCode){inviteCode='';try{history.replaceState(null,'','/')}catch{}}
  const key=r?[r.code,r.phase,r.me,r.stage,r.stage==='lobby'?version:'',r.done,r.stage==='paint'&&[r.won,r.finishing]].join('-'):user?'welcome-'+user.name+'-'+user.nick:'auth-'+invite;
  const changed=versionChanged&&$('#ask').open&&$('#ask').classList.contains('confirm-game')&&['lobby','result'].includes(r?.stage);
  if(rootKey===key){
    if(changed){$('#ask').close('cancel');notify('名单有变化，请重新确认')}
    refreshPart();renderNav();return
  }
  const keep=!switched&&r?.stage==='lobby'&&rootKey.startsWith(r.code+'-'+r.phase+'-')&&root.dataset.stage==='lobby';
  const expanded=keep?all('details[open][id]').map(d=>d.id):[];
  const scroll=keep?all('[data-scroll]').map(el=>el.scrollTop):[];
  rootKey=key;cleanup();renderNav();render();
  for(const id of expanded){const d=q('#'+id);if(d)d.open=true}
  if(keep)all('[data-scroll]').forEach((el,i)=>{if(scroll[i])el.scrollTop=scroll[i]});
  if(keep&&!reduced()&&r.people.length!==previous.people.length)
    q('.seat-heading b')?.animate?.([{background:'#ffe6a5'},{background:'transparent'}],{duration:650});
  if(changed)notify('名单或游戏有变化，请重新确认');
  if(previous?.code&&r?.code===previous.code&&previous.phase!==r.phase){
    if(r.stage==='result')buzzOnce([14,35,20]);
    else if(['answer','served','rest'].includes(r.stage)&&r.total?.[r.me]>previous.total?.[previous.me])buzzOnce([11,25,12]);
    else if(r.stage==='aim'||r.stage==='page'||r.stage==='flash'||r.stage==='pick'&&r.artist===r.me)buzzOnce(11)
  }
  if(!keep&&!['paint','flash','page','aim','edit'].includes(r?.stage))window.scrollTo(0,0)
}
async function poll(force=false){
  refreshAll||=force;
  if(reading||pending){backlog=true;return}
  force=refreshAll||!!unsent;refreshAll=false;
  reading=true;const before=generation;
  try{
    const v=await api('state?v='+(force?'':version));
    if(before!==generation)return;
    receive(v);
    // 连续失败只留最后一次编辑，先核对服务器的座位、阶段和修订号。
    const draft=unsent;unsent=null;
    if(draft&&r?.code===draft.data.code&&r.me===draft.me&&r.phase===draft.data.phase&&
       (!r.end||now()<r.end)&&!r.finishing&&!r.done&&revision===draft.data.rev&&r.rev<revision){
      if(draft.data.type==='choose'){r.choice=draft.data.value;refreshPart()}
      request('act',draft.data,null,true)
    }
  }
  catch(e){if(!offline&&++poorLink>=2){offline=true;notify('正在重连…',0)}}
  finally{reading=false;if(backlog&&!pending){backlog=false;poll()}}
}
function request(path,data,callback,resumed=false){
  const stamp=data.phase;
  const replaceable=path==='act'&&['draft','aim','choose'].includes(data.type);
  if(unsent&&stamp&&data.rev>unsent.data.rev)unsent=null;
  const lock=stamp&&['submit','lobby','pick','next','start','prepareStart','guess','finish','giveup'].includes(data.type)?data.code+'.'+stamp+'.'+data.type:null;
  if(lock&&requests.has(lock))return Promise.resolve();
  if(lock)requests.add(lock);
  const button=path==='act'&&['submit','pick','next','start','prepareStart','guess','finish','select'].includes(data.type)
    ?(actionButton?.isConnected?actionButton:data.type==='guess'?q('#riddleForm button,#typeGuess button'):null):null;
  if(button)button.setAttribute('aria-busy','true');
  pending++;generation++;
  job=job.then(async()=>{
    if(stamp&&(r?.phase!==stamp||r.code!==data.code))return;
    if(replaceable&&data.rev<revision)return;
    if(!practice&&!user&&(path==='create'||path==='join')){
      const signed=await api('enter',{nick:data.nick,invite:data.invite});
      const verified=await api('state');
      if(!verified.me||verified.me.nick!==signed.me.nick||verified.me.name!==signed.me.name)
        throw Error('浏览器没能保留登录，请允许本站 Cookie 后重试');
      receive(verified);
      if(verified.room)return;
      if(path==='join'&&q('[name=code]'))q('[name=code]').value=data.code;
    }
    const v=await api(path,data);
    if(!practice&&['enter','register','login'].includes(path)&&v.me){
      const verified=await api('state');
      if(!verified.me||verified.me.name!==v.me.name||verified.me.nick!==v.me.nick)
        throw Error('浏览器没能保留登录，请允许本站 Cookie，并用独立浏览器窗口重新打开');
      receive(verified)
    }else receive(v);
    callback?.(v.reply);
  }).catch(e=>{
    const network=['TypeError','AbortError','SyntaxError','NetworkError'].includes(e.name);
    if(network&&replaceable&&!resumed&&r?.phase===stamp&&r.code===data.code&&data.rev===revision){
      unsent={data,me:r.me};notify('网络不稳，正在重连…',2200)
    }else if(!replaceable||data.rev===revision){
      entryError(network?'暂时连不上房间，请检查网络或服务是否已启动':e.message)
    }
    backlog=true
  }).finally(()=>{button?.removeAttribute('aria-busy');if(lock)requests.delete(lock);pending--;if(!pending&&backlog){backlog=false;poll()}});
  return job
}
function send(type,value,callback,other={}){
  if(!r)return;
  if(type==='draft'&&!practice)value=JSON.parse(JSON.stringify(value));
  return request('act',{type,value,code:r.code,phase:r.phase,rev:++revision,...other},callback)
}
let navStamp='';
function renderNav(){
 const key=JSON.stringify([user?.nick,r?.code,r?.stage,r?.me,r?.host,r?.people?.length,canTake]);
 if(key===navStamp)return;
 navStamp=key;
 if(practice){
   if(!r){nav.innerHTML='';return}
   nav.innerHTML=r.stage==='lobby'?`<span class="top-room">${esc(user.nick)} · ${r.people.length-1} 位 AI</span>`:act('back','回选单','small quiet');
   return
 }
 nav.innerHTML=!user?'':`<span class="top-room">${r&&r.stage!=='lobby'?'房间 '+r.code:esc(user.nick)}</span>`+
 (canTake?act('take','接任房主','small take'):'')+(!r?act('logout','退出','small quiet'):
 r.stage==='lobby'?act('leave','离开','small quiet'):r.me===r.host?act('back','回大厅','small quiet'):'')
}
function backToRoom(){
 if(!r?.id)return;
 const phase=r.phase;
 if(r.stage==='result')send('lobby');
 else ask(practice?'结束这局，回到选单？':'结束这局，让所有人回大厅？',()=>{if(r?.phase===phase)send('lobby')})
}
async function copyInvite(){
 const code=r.code,url=location.origin+'/?room='+code;
 const hint=['127.0.0.1','localhost'].includes(location.hostname)?'已复制，只能在这台电脑打开':'已复制邀请链接';
 try{await navigator.clipboard.writeText(url)}
 catch{
   if(r?.code!==code||!q('#inviteLink'))return;
   const box=q('#inviteLink');box.hidden=false;box.value=url;box.focus({preventScroll:true});box.select();box.setSelectionRange(0,url.length);
   let copied=false;try{copied=document.execCommand('copy')}catch{}
   if(!copied)return notify('长按选中的链接即可复制');
   box.hidden=true
 }
 if(r?.code===code){notify(hint);buzzOnce(12)}
}
function controls(e){
  const b=e.target.closest('button[data-room]');
  if(!b||b.disabled)return;
  const [k,val]=b.dataset.room.split(':'),i=+val;
  if(k==='auth'){if(!pending){authMode=val;landing();window.scrollTo(0,0)}return}
  if(k==='logout'){const leave=()=>{authMode='enter';request('logout',{})};
    if(user?.quick)ask('退出后将忘记这次的身份，再输入同名也会是新玩家。确定退出？',leave);else leave();return}
  if(k==='create'){enterRoom(val);return}
  if(!r)return;
  const phase=r.phase,guard=fn=>()=>{if(phase===r?.phase)fn()};
  if(k==='copy'){
    copyInvite()
  }
  if(k==='leave')request('leave',{code:r.code});
  if(k==='take')send('take');
  if(k==='fill'||k==='clear'){
    if(pending||r.me!==r.host||r.stage!=='lobby')return;
    const total=k==='clear'?r.people.filter(p=>!p.bot).length:target;
    b.disabled=true;
    const label=b.textContent;b.textContent='调整中…';
    send('fill',total).finally(()=>{if(b.isConnected){b.disabled=false;b.textContent=label}})
  }
  if(k==='remove'){
    const member=r.people[i].member;
    ask('让 '+label(i)+' 离开房间？',guard(()=>send('remove',i,null,{member})))
  }
  if(k==='transfer'){
    const member=r.people[i].member;
    ask('把房主交给 '+label(i)+'？',guard(()=>send('transfer',i,null,{member})))
  }
  if(k==='back')backToRoom();
  if(k==='switch'&&!pending&&r.stage==='result'&&r.me===r.host){
    send('lobby',null,()=>{
      const picker=q('#switcher');
      if(!picker)return;
      picker.open=true;picker.scrollIntoView({block:'start'})
    })
  }
  if(k==='select'&&!pending)send('select',val);
  if(k==='start')confirmGame(val);
  if(k==='next')send('next');
  if(k==='giveup')send('giveup');
  if(k==='finish')ask(r.stage==='edit'?'用每个人当前的底片放映？':'按已经收到的票揭晓？',guard(()=>send('finish')))
}
// 抬手时页面可能已进入下一轮。只屏蔽相同位置的连按，不影响快闪连点和画板工具。
root.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act],button[data-room]');
 if(!b||!e.isTrusted||!e.detail||b.disabled)return;
 const type=(b.dataset.act||b.dataset.room).split(':')[0];
 if((type==='next'&&b.dataset.act)||!['start','back','next','done','send','end','finish','choose','pick','giveup'].includes(type)){lastTap=null;return}
 const t=performance.now();
 if(lastTap&&t-lastTap.t<250&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<20){
   e.preventDefault();e.stopImmediatePropagation();return
 }
 lastTap={x:e.clientX,y:e.clientY,t}
},true);
let actionButton=null;
// 只在明确落指选中时反馈。滚动、拖笔、倒计时、同步更新不触发短振。
root.addEventListener('click',e=>{
 const b=e.target.closest('button,summary');if(!b||b.disabled)return;
 const kind=(b.dataset.room||b.dataset.act||'').split(':')[0];
 actionButton=b;
 setTimeout(()=>{if(actionButton===b)actionButton=null},0);
 if(b.matches('[data-size],[data-adjust],[data-col],[data-tool],[data-shape],[data-style],[data-tab]')||
    ['choose','pick','pickLine','move','ink','costume','card','ring','select','fill','openLook','revert','go'].includes(kind)){
   if(b.getAttribute('aria-pressed')!=='true'||kind==='ring')buzzOnce(8)
 }else if(['done','send','end','create','start'].includes(kind)||b.value==='yes')buzzOnce(14)
},true);
root.addEventListener('click',controls);
function gamePicker(action,skip){
 return '<div class="mini-shelf door-games">'+catalog.filter(c=>c[0]!==skip).map(row=>{
   const [id,name,type,,color]=row;
   return `<button class="mini-game" type="button" data-room="${action}:${id}" style="--paper-tint:${color}">
     <span class="mini-art">${svg(row)}</span><span class="game-caption"><b>${name}</b><small>${type}</small></span><i class="game-arrow">${icon('arrow')}</i></button>`
 }).join('')+'</div>'
}
const cleanCode=v=>v.normalize('NFKC').replace(/[\s-]/g,'');
function enterRoom(game){
 if(r||pending)return;
 const field=q('[name=nick]'),codeField=q('[name=code]'),pwd=q('[name=invite]');
 const nick=field.value.trim(),code=cleanCode(codeField.value);
 function warn(input,message){entryError(message);input.focus();input.scrollIntoView({block:'center'})}
 if(!nick||Array.from(nick).length>12||!/[^ \p{Z}\p{C}\p{M}\u2800\u3164\uffa0]/u.test(nick))return warn(field,'请填 1～12 个字的名称');
 if(pwd&&!pwd.value)return warn(pwd,'请填入场口令');
 if(!game&&!/^[1-9]\d{5}$/.test(code))return warn(codeField,'请输入六位房间码');
 q('#entryError').hidden=true;document.activeElement?.blur();
 const buttons=all('.door button'),chosen=game?q('[data-room="create:'+game+'"]'):q('#join button');
 buttons.forEach(b=>b.disabled=true);
 chosen?.setAttribute('aria-busy','true');
 const fields={nick,...(game?{game}:{code})};
 if(pwd)fields.invite=pwd.value;
 request(game?'create':'join',fields).finally(()=>{chosen?.removeAttribute('aria-busy');buttons.forEach(b=>b.disabled=false)})
}
function landing(){
 const reg=authMode==='register',quick=user||authMode==='enter';
 const nameField=`<label class="field"><span>你的名称</span><input name="nick" maxlength="24" autocomplete="nickname" enterkeyhint="done" placeholder="填个熟悉的名字，可重名" value="${esc(user?.nick||'')}" required></label>`;
 const extra=!user&&invite?'<label class="field">入场口令<input type="password" name="invite" placeholder="由房主提供" required></label>':'';
 const error='<p id="entryError" class="entry-error" role="alert" hidden></p>';
 if(!user)nav.innerHTML=quick?act('auth:login','账号登录','small quiet')+act('auth:register','注册','small signup'):'';
 if(quick){
   ui.innerHTML=`<div class="door">
    <section class="door-welcome">
     <div class="door-head"><h1>下课了，<span>玩一局</span>？</h1>${flight}</div>
     <form class="panel" id="join" novalidate>
       ${nameField}${extra}
       <div class="code-entry">
        <label class="pin-slot">${icon('ticket')}<input class="pin" aria-label="房间码" enterkeyhint="go" inputmode="numeric" name="code" autocomplete="off" maxlength="16" value="${inviteCode}" placeholder="六位房间码"></label>
        <button class="game-btn primary" type="submit">加入${icon('arrow')}</button>
       </div>${error}
     </form>
    </section>
    <section class="door-catalog">
      <div class="between door-title"><h2>选游戏建房</h2><small>${icon('group')}8～30 人</small></div>${gamePicker('create')}
    </section>
   </div>`;
   const pin=q('[name=code]'),field=q('[name=nick]');
   q('#join').onsubmit=e=>{e.preventDefault();enterRoom()};
   field.onkeydown=e=>{
     if(e.key!=='Enter'||e.isComposing)return;
     e.preventDefault();if(pin.value)enterRoom();else field.blur()
   };
   pin.oninput=e=>{
     if(e.isComposing)return;
     const code=cleanCode(pin.value);if(/^\d*$/.test(code))pin.value=code;
     if(/^\d{6}$/.test(code))enterRoom()
   };
   return
 }
 ui.innerHTML=`<div class="hall"><section class="welcome">${svg(catalog[0])}<h1>${reg?'注册账号':'欢迎回来'}</h1></section><div class="panel stack">
   <div class="tabs entry-tabs">${['enter','login','register'].map((m,i)=>act('auth:'+m,['取名进入','账号登录','注册'][i],m===authMode?'chosen':'')).join('')}</div>
   <form class="stack" id="account">${reg?nameField:''}
     <label class="field">账号<input name="name" minlength="2" maxlength="24" autocomplete="username" autocapitalize="off" placeholder="汉字、字母或数字" required></label>
     <label class="field">密码<input name="pass" type="password" autocomplete="${reg?'new-password':'current-password'}" minlength="8" maxlength="128" placeholder="至少 8 个字符" required></label>
     ${reg?extra:''}<button class="game-btn primary">${reg?'注册并进入':'登录'}</button>
   </form>${error}</div></div>`;
 q('.chosen')?.setAttribute('aria-pressed','true');
 q('#account').onsubmit=e=>{
   e.preventDefault();if(pending)return;
   const b=q('#account button'),fields=Object.fromEntries(new FormData(e.target));
   b.disabled=true;b.setAttribute('aria-busy','true');
   request(authMode,fields).finally(()=>{b.disabled=false;b.removeAttribute('aria-busy')})
 }
}
function entryError(text){
 const p=q('#entryError');
 if(!p)return notify(text);
 p.textContent=text;p.hidden=false;
 if(p.getBoundingClientRect().bottom>innerHeight)p.scrollIntoView({block:'center'})
}
function confirmGame(id){
 if(pending||!r||r.me!==r.host)return;
 if(practice)return send('start',id);
 const phase=r.phase,code=r.code,checked=version,humans=r.people.filter(p=>!p.bot).length,bots=r.people.length-humans;
 send('prepareStart',id,reply=>{
   if(r?.code!==code||r.phase!==phase||version!==checked||!reply?.ticket)return;
   const msg=`${humans} 位同学${bots?' ＋ '+bots+' 位 AI':''}，共 ${r.people.length} 人。人齐了吗？`;
   ask(msg,()=>{
     if(r?.code!==code||r.phase!==phase||version!==checked)return notify('名单有变化，请重新确认');
     send('start',id,null,{ticket:reply.ticket})
   },getName(id))
 },{version:checked})
}
function setupSize(h,n){
 const min=Math.max(8,h),group=q('#fill'),minus=q('[data-adjust="-1"]'),plus=q('[data-adjust="1"]');
 const apply=q('[data-room=fill]'),out=q('#targetSize'),count=q('#botCount');
 function selectSize(value){
   target=clamp(value,min,30);
   minus.disabled=target===min;plus.disabled=target===30;
   out.textContent=target+' 人';count.textContent=h+' 位同学 ＋ '+(target-h)+' 位 AI';
   for(const b of all('[data-size]'))b.setAttribute('aria-pressed',+b.dataset.size===target);
   apply.disabled=target===n;
   apply.textContent=target===n?'已就位':target>n?'AI 补齐':'调整 AI'
 }
 group.onclick=e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.dataset.adjust)selectSize(target+Number(b.dataset.adjust));
   else if(b.dataset.size)selectSize(+b.dataset.size)
 };
 selectSize(target)
}
function lobby(){
 if(practice)return practice.lobby();
 const host=r.host===r.me,people=r.people,n=people.length,h=people.filter(p=>!p.bot).length;
 const row=catalog.find(c=>c[0]===r.selected),missing=r.missing||[],ready=n>=8&&!missing.length;
 if(targetRoom!==r.code){targetRoom=r.code;target=n>h?Math.max(n,8):20}
 target=Math.max(target,h);
 const statusDot=i=>`<span class="seat-signal${missing.includes(i)?' absent':''}" role="img" aria-label="${missing.includes(i)?'连接中断':'已连接'}"></span>`;
 const seat=(p,i)=>`<span class="seat ${p.bot?'bot':i===r.me?'me':''} ${missing.includes(i)?'away':''}">${p.bot?'':statusDot(i)}<b>${nick(i)}</b>${p.bot?'<i>AI</i>':i===r.host?'<i>房主</i>':i===r.me?'<i>我</i>':''}</span>`;
 const roomKey=`<header class="roombar"><div><span>房间码</span><b class="room-code">${r.code}</b></div>
  ${act('copy',icon('copy')+(['127.0.0.1','localhost'].includes(location.hostname)?'复制本机链接':'复制邀请链接'),'small')}
  <input id="inviteLink" readonly hidden aria-label="邀请链接"></header>`;
 const note=missing.length?'等大家到齐':n<8?'还差 '+(8-n)+' 人':'等房主开始';
 const proceed=host?`<button type="button" class="game-btn wide primary launch" data-room="start:${r.selected}" ${ready?'':'disabled'}>${ready?'开始游戏 · '+n+' 人 '+icon('arrow'):note}</button>`:`<div class="waiting-note" role="status"><i></i>${note}，开局后自动进入</div>`;
 const preset=[...new Set([Math.max(8,h),12,16,20,24,30])].filter(v=>v>=h);
 const adjust=host&&h<30?`<div id="fill" role="group" aria-label="调整全场人数">
   <div class="fill-title"><b>目标人数</b><span id="botCount"></span>${n>h?act('clear','清空 AI','small quiet'):''}</div>
   <div class="fill-row"><div class="stepper">
   <button type="button" aria-label="减少一人" data-adjust="-1">−</button>
   <output aria-live="polite" id="targetSize"></output>
   <button type="button" aria-label="增加一人" data-adjust="1">＋</button>
   </div>${act('fill','AI 补齐','small')}</div>
   <div class="presets">${preset.map(v=>`<button type="button" data-size="${v}" aria-label="共 ${v} 人">${v}</button>`).join('')}</div>
 </div>`:'';
 const manage=host&&n>1?`<details id="manage"><summary>管理座位<small>真人优先替换 AI</small></summary><div class="roster" data-scroll>${people.map((p,i)=>i===r.me?'':`<div class="between"><b class="manage-name">${p.bot?'':statusDot(i)}<span>${nick(i)}${p.bot?' AI':''}</span></b><div>${p.bot||missing.includes(i)?'':act('transfer:'+i,'转让房主','small quiet')}${act('remove:'+i,'移出','small quiet')}</div></div>`).join('')}</div></details>`:'';
 const members=people.map((p,i)=>p.bot?'':seat(p,i)).join('');
 ui.innerHTML=`<div class="waiting-room">
  <section class="room-sheet">
    ${roomKey}
    <div class="chosen-game" style="--tint:${row[4]}"><div>${svg(row)}</div><div><h2>${row[1]}</h2><small>${row[3]}</small></div></div>
    <div class="room-body stack">
     <div class="between seat-heading"><b>${icon('group')}已入座　${n}<small> / 30</small></b><span>${h} 位同学${n>h?' · '+(n-h)+' 位 AI':''}</span></div>
     <div class="seats" data-scroll>${members}</div>
     ${!host&&n>h?`<details id="members"><summary>查看 ${n-h} 位 AI</summary><div class="seats" data-scroll>${people.map((p,i)=>p.bot?seat(p,i):'').join('')}</div></details>`:''}
     ${adjust}${proceed}${manage}
    </div>
  </section>
  ${host?`<details class="switcher" id="switcher"><summary>${icon('swap')}换游戏<small>保留房间和积分</small></summary>${gamePicker('select',r.selected)}</details>`:''}
  ${totalBoard()}${pastBoards()}
 </div>`;
 if(adjust)setupSize(h,n)
}

function show(content,actions={}){
 const area=q('#surface');
 area.innerHTML=`<div class="panel stack">${content}</div>`;
 area.onclick=e=>{
   const b=e.target.closest('[data-act]');if(!b||b.disabled||!area.contains(b))return;
   const [k,v]=b.dataset.act.split(':');if(Object.hasOwn(actions,k))actions[k](v,b,e)
 }
}
function stamp(name){return `<header><span class="pill">${name}</span>${clockBadge()}</header>${bar(1)}`}
function ticking(){
 const phase=r.phase;
 function draw(){
   if(!r||r.phase!==phase)return;
   const t=Math.max(0,r.end-now()),c=q('#clock');
   if(c){
     const title=(r.stage==='aim'?(Math.ceil(t/100)/10).toFixed(1):Math.ceil(t/1000))+' 秒';
     if(c.textContent!==title){
       c.textContent=title;
       if(!reduced()&&r.stage!=='aim'&&t>0&&t<3050)c.animate?.([{transform:'scale(1.11)'},{transform:'scale(1)'}],{duration:200});
     }
     c.parentNode.classList.toggle('urgent',t<=5000)
   }
   if(c&&q('.line i'))q('.line i').style.width=clamp(t/(r.stage==='emoji'?(r.windowMs||18000):r.stage==='paint'?r.clock:r.end-r.since)*100,0,100)+'%';
 }
 draw();expiry=setInterval(draw,90)
}
function render(){
 if(!r||r.id!=='estimate'||r.stage==='read'||lastBoard?.round!==r.round)lastBoard=null;
 root.dataset.game=r?.id||'';root.dataset.stage=r?.stage||'';
 root.style.setProperty('--game-tint',catalog.find(c=>c[0]===r?.id)?.[4]||'#e2f0e7');
 $('#gameName').textContent=r?.id?getName(r.id):'';
 if(!r)return practice?practice.welcome():landing();
 if(r.stage==='lobby')return lobby();
 ui.innerHTML=`<section id="round"><div class="between titlebar"><h2><i></i>${getName(r.id)}</h2><span class="muted">${nick(r.me)} · ${r.people.length} 人</span></div>
 <div id="surface"></div>${r.stage!=='result'&&scoreRule(r.id)?'<section id="liveBoard" class="leaders" aria-label="本局实时排名"></section>':''}<div id="below" class="foot"></div></section>`;
 const phase=r.phase;
 const waiting=r.done&&['choose','edit','page'].includes(r.stage);
 if(waiting){
   const choice=r.stage==='choose'&&r.choice>=0?r.card.parts[r.choice+1]:'';
   const sent=r.stage==='edit'?'底片已交':r.stage==='page'?'已传给下一位':'已选好';
   show(`${r.end?stamp(r.stage==='choose'?'第 '+(r.round+1)+' / 12 题':'第 '+(r.round+1)+' / 5 页'):''}
    <div class="sent-state">
     <i>${icon('check')}</i><b>${sent}</b>
     ${choice?`<h2>${esc(choice)}</h2>`:''}
     <div class="people-line" aria-hidden="true">${r.people.map(()=>'<span></span>').join('')}</div>
     <p role="status">还差 <strong id="left"></strong> 人${r.stage==='choose'?'揭晓答案':r.stage==='page'?'翻页':'开始放映'}</p>
    </div>`);
   const seats=all('.people-line span');
   refreshPart=()=>{
     q('#left').textContent=r.people.length-r.count;
     seats.forEach((el,i)=>el.classList.toggle('ready',i<r.count))
   };
 }else ({lunch:counterUI,emoji:emojiUI,major:majorUI,chain:relayUI,curl:rinkUI,orange:filmUI,estimate:flashUI,draw:sketchUI})[r.id]();
 // 结算操作跟在前三名后面，长回顾列表滚动时不会被浮动按钮挡住。
 if(r.stage==='result')q('.placing>.boardlist')?.after(q('#below'));
 refreshPart();
 if(r.end&&!['flash','sliding'].includes(r.stage))ticking();
 let scoreKey='';
 const footer=()=>{
   const board=q('#liveBoard');
   if(board){
     const signature=r.total.join(',')+'|'+(r.centerRates||[]).join(',');
     if(scoreKey!==signature){
       scoreKey=signature;updateLeaders(board)
     }
   }
   const host=r.me===r.host,st=r.stage;
   let controls='';
   if(st==='result'&&host&&r.missing?.length)controls=act('back','回大厅管理座位','wide');
   else if(st==='result')controls=host?`<div class="grid2">${act(practice?'back':'switch','选别的游戏')}${act('start:'+r.id,'再玩一局','primary')}</div>`:'等房主选择下一局';
   else if(st==='answer'&&r.id==='major')controls=host?act('next',r.round===11?'看全场排名':'下一题','primary'):'等房主继续';
   else if(['choose','edit'].includes(st)&&(!waiting||st==='edit'&&host)){
     controls=`<div class="between"><span class="muted">${r.count} / ${r.people.length} 人完成</span>${host&&st==='edit'?act('finish','提前放映','small quiet'):''}</div>`
   }
   const area=q('#below');
   if(area.dataset.content!==controls){area.innerHTML=controls;area.dataset.content=controls}
 };
 footer();const update=refreshPart;
 refreshPart=()=>{update();footer()};
 requestAnimationFrame(()=>{
   if(r?.phase===phase&&(r.end||r.stage==='edit')){
     if(window.innerWidth<=520)window.scrollTo(0,0);
     else q('#round')?.scrollIntoView({block:'start'})
   }
 })
}
function points(value,id=r.id){return id==='curl'?Number(value).toFixed(2):String(value)}
function scoreRows(id,record=null){
 return r.people.flatMap((p,i)=>{
   if(record&&!record[i])return [];
   const entry=record?.[i],score=entry?.score??r.total[i];
   const tie=id==='curl'?entry?.ratio??r.centerRates?.[i]??0:0;
   return [{i,score,tie,games:entry?.games}]
 }).sort((a,b)=>b.score-a.score||b.tie-a.tie||a.i-b.i).map((a,j,list)=>{
   const prev=list[j-1];a.rank=prev&&a.score===prev.score&&a.tie===prev.tie?prev.rank:j+1;return a
 })
}
const myPlace=()=>scoreRows(r.id).find(a=>a.i===r.me)?.rank;
function rankRow(id,{i,rank,score,tie,games}){
 const gain=r.stage==='result'&&r.id===id&&!games&&r.earned?`<small class="award">总榜 ＋${r.earned[i]}</small>`:'';
 const credit=games&&id!=='overall'?r.records?.[id]?.[i]??(r.id===id?r.record?.[i]:null):null;
 const creditText=credit?`<small class="award">计入总榜 ${credit.points} 分</small>`:'';
 const detail=id==='curl'&&rank!=='–'?`<small class="muted"> · ${(tie*100).toFixed(1)}%</small>`:'';
 return `<div class="rank-row ${rank===1?'winner ':''}${i===r.me?'me':''}" data-rank="${rank}"><b>${rank}</b><span>${nick(i)}${i===r.me?' · 我':r.people[i].bot?' <small class="muted">AI</small>':''}${games?`<small>　${games} 局</small>`:''}</span><b>${points(score,id)} 分${detail}${gain}${creditText}</b></div>`
}
const scoreRule=id=>({lunch:'每道菜 2～6 分，刚好满员再加 1 分，超员整队 0 分。',emoji:'首位 3 分，第二位 2 分，其余答对者 1 分。首答后最多剩 4 秒。',major:'猜中最多票得 1 分，并列都算。',draw:'猜手依次得 30、18、12 分，之后每人 6 分。只差一人时画手得 36 分。全中或没人中，全员 0 分。',estimate:'每关按全场名次计 100～10 分，失误 0 分。表现相同时比用时，停桥、接叶、数三秒只看表现。',curl:'每轮得分 = 全队人均分 ＋ 自己这壶的一半。累计同分时比各轮队伍平均进心率。'})[id]||'';
// 六款竞赛共用一张榜。只重绘分数变化的区域，保留输入法、画布和焦点。
function topRows(id,list){
 const shown=list.slice(0,3),self=list.find(a=>a.i===r.me);
 if(self&&!shown.includes(self))shown.push(self);
 return shown.map(row=>rankRow(id,row)).join('')
}
function updateLeaders(board){
 const list=scoreRows(r.id),me=list.find(x=>x.i===r.me);
 const before=board.dataset.score;
 const extra=r.id==='curl'&&r.settled?' · 进心率':'';
 const active=list.some(x=>x.score>0);
 if(!active)for(const x of list)x.rank='–';
 board.dataset.score=me.score;
 board.innerHTML=`<header><b>${icon('cup')}本局前三<small>${r.stage==='paint'?' · 暂计':extra}</small></b><span class="my-score" role="status">我${active?' · 第 '+me.rank+' 名':''}　${points(me.score)} 分</span></header>
    <div class="boardlist">${topRows(r.id,list)}</div>`;
 if(before!=null&&me.score>Number(before)&&!reduced()){
   board.querySelector('.my-score').animate?.([{background:'#ffc95e',transform:'scale(1.035)'},{background:'#ffedba',transform:'scale(1)'}],{duration:360})
 }
}
function pastBoard(id,record){
 const rows=scoreRows(id,record);
 return `<details class="club"><summary>${getName(id)} · 原分累计</summary><p class="muted">${scoreRule(id)}</p>
  <div class="boardlist">${rows.map(row=>rankRow(id,row)).join('')}</div></details>`
}
function totalBoard(){
 const lobby=r.stage==='lobby';
 if(!r.overall&&!lobby)return '';
 const list=scoreRows('overall',r.overall||[]);
 const mine=list.find(a=>a.i===r.me);
 const personal=mine?`第 ${mine.rank} 名 · ${mine.score} 分`:'未参赛';
 const credits=(r.credits||[]).map(x=>`<div class="between"><span>${getName(x.id)} · ${x.games} 局</span><b>${x.points} 分</b></div>`).join('');
 const rule='每局按名次折算，第一名 100 分，末名 0 分。并列平分所占名次的分数，全场零分则不计分。AI 一起排，滚动的填空和画画接龙不计分。';
 const split=credits?`<section class="credit-split"><b>我的积分明细</b>${credits}</section>`:'';
 if(lobby){
   const absent=r.people.flatMap((p,i)=>r.overall?.[i]?[]:[{i,rank:'–',score:0}]);
   const rows=[...list,...absent];
   return `<section class="leaders room-totals" id="overall">
     <header><b>${icon('cup')}房间总积分</b><span class="my-score">${mine?'第 '+mine.rank+' 名 · ':''}我 ${mine?.score||0} 分</span></header>
     ${list.length?`<div class="boardlist">${topRows('overall',rows)}</div>`:''}
     <details id="scoreDetail"><summary>全部 ${rows.length} 人与计分规则</summary>
       <div class="boardlist" data-scroll>${rows.map(a=>rankRow('overall',a)).join('')}</div>
       ${split}<p class="muted">${rule}</p></details></section>`
 }
 return `<details class="club summit" id="overall"><summary>房间总榜　${personal}</summary>
  <p class="muted">${rule}</p>
  <div class="boardlist">${list.map(row=>rankRow('overall',row)).join('')}</div>
  ${split}</details>`
}
function pastBoards(){
 const pairs=Object.entries(r.records||{});
 return pairs.length?`<div class="past-scores">${pairs.map(([id,rows])=>pastBoard(id,rows)).join('')}</div>`:''
}
function ranking(){
 const list=scoreRows(r.id),rows=list.map(row=>rankRow(r.id,row));
 const mine=list.findIndex(a=>a.i===r.me);
 const history=r.stage==='result'&&r.record?pastBoard(r.id,r.record):'';
 return `<section class="placing">
    ${r.earned?`<div class="result-credit"><span>本局第 ${list[mine].rank} 名</span><b>总榜 ＋${r.earned[r.me]} 分</b></div>${totalBoard()}`:''}
    ${scoreRule(r.id)?`<p class="muted">${scoreRule(r.id)}</p>`:''}
    <div class="boardlist">${rows.slice(0,3).join('')}${mine>=3?rows[mine]:''}</div>
    <details><summary>我的名次 · 第 ${list[mine].rank} 名　查看全部 ${rows.length} 人</summary><div class="boardlist">${rows.join('')}</div></details>
    ${history}
  </section>`
}
function majorUI(){
 if(r.stage==='choose'){
   const {topic,parts}=r.card;
   show(`${stamp(topic+' · '+(r.round+1)+' / 12')}
   <h2>${esc(parts[0])}</h2><b>猜哪一项票数最多</b><div class="ballot-options count-${parts.length-1}">${parts.slice(1).map((v,i)=>btn('choose:'+i,`<span class="letter">${'ABCDEF'[i]}</span><span>${esc(v)}</span><i>${icon('check')}</i>`,'choice')).join('')}</div>`,{
     choose:(i,b)=>{
       const choices=all('.choice');
       choices.forEach(c=>{c.disabled=true;c.setAttribute('aria-pressed',c===b)});
       submit(+i).finally(()=>choices.forEach(c=>{if(c.isConnected){c.disabled=false;c.removeAttribute('aria-pressed')}}))
     }
   });
   return
 }
 const dist=c=>c.parts.slice(1).map((v,i)=>`<div class="vote-option ${c.counts[i]&&Math.max(...c.counts)===c.counts[i]?'best':''} ${i===c.mine?'my-vote':''}" style="--ratio:${100*c.counts[i]/Math.max(sum(c.counts),1)}%;--stagger:${i*55}ms"><span>${i===c.mine?'✓ ':''}${esc(v)}</span><b>${c.counts[i]} 票</b></div>`).join('');
 if(r.stage==='answer'){
   const c=r.logs.at(-1),ok=c.counts[c.mine]===Math.max(...c.counts);
   return show(`${stamp((r.round===11?'看排名':'下一题')+' · '+r.total[r.me]+' 分 · 第 '+myPlace()+' 名')}<h2>${esc(c.parts[0])}</h2>${dist(c)}<div class="note between"><b>${c.mine<0?'这题未投票':ok?'猜中了！ ＋1':'这次没押中'}</b><span>${!sum(c.counts)?'无人投票':c.counts.filter(x=>x===Math.max(...c.counts)).length>1?'并列最高':diff(c)===1?'只差一票！':'领先 '+diff(c)+' 票'}</span></div>`)
 }
 function diff(c){const [a,b]=c.counts.slice().sort((x,y)=>y-x);return a-b}
 show(`<h2>谁最懂老同学？</h2>${ranking()}<h3>分歧最大的题</h3>${r.logs.slice().sort((x,y)=>diff(x)-diff(y)).map(c=>`<details><summary>${esc(c.parts[0])}</summary><div class="stack">${dist(c)}</div></details>`).join('')}`)
}
function composing(box){
 let ime=false;
 box.addEventListener('compositionstart',()=>ime=true);
 box.addEventListener('compositionend',()=>{ime=false;box.dispatchEvent(new Event('input',{bubbles:true}))});
 return ()=>ime
}
function writeBox(title,card,prompt,placeholder,draft){
 show(`${stamp(title)}${card}<label class="gap"><b>${prompt}</b><textarea id="slip" rows="3" maxlength="70" placeholder="${placeholder}"></textarea></label>
 ${btn('send','写好，往下传','primary')}`,{send:()=>{if(!ime())submit(box.value)}});
 const box=q('#slip'),ime=composing(box);box.value=draft||'';
 const checkText=()=>{
   const send=q('[data-act=send]');
   send.disabled=ime();send.textContent=box.value.trim()?'写好，往下传':'传一张白页'
 };
 checkText();box.oninput=()=>{checkText();if(!ime())queueDraft(()=>box.value,170)}
}

function rinkUI(){
 if(r.stage==='iceIntro'){
   const shot=(dx,pts,title)=>`<div><svg viewBox="0 0 106 86" aria-hidden="true">
     <circle cx="40" cy="43" r="30" fill="#f7fcfa" stroke="#59968a" stroke-width="1.4"/>
     <circle cx="40" cy="43" r="23" fill="#d5efea" stroke="#7fb9af"/>
     <circle cx="40" cy="43" r="15" fill="#ffdf9a" stroke="#32665e"/>
     <g class="sample-rock" transform="translate(${dx} 43)"><ellipse cy="4" rx="12" ry="10" fill="#264742" opacity=".15"/>
     <circle r="12" fill="#e67149" stroke="#7a3525" stroke-width="1.2"/><circle r="8" stroke="#fff8dc" fill="none" stroke-width="2"/>
     <path d="M-4 -2h8v4" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round"/></g></svg>
     <span>${title}</span><b>${pts} 分</b></div>`;
   show(`${stamp('玩法 · 共 '+r.rounds+' 轮')}
     <h2>选个圈，小心撞车！</h2>
     <p>每轮重新分队，同桌随机混坐。只看得到部分队色，<b>同色跨桌算一队</b>。</p>
     <p>${icon('aim')} <b>8 秒</b>内点冰面或字母选落点，倒计时一到，所有壶同时出发。</p>
     <div class="rink-guide"><b>比如，停在一个 6 分圈附近</b>
       <div class="sample-shots">${shot(40,6,'中心进圈')}${shot(75,3,'擦到外圈')}${shot(90,0,'没碰到')}</div>
     </div>
     <div class="ice-formula"><b>全队人均分 ＋ 自己壶分的一半</b><span>人均 4 分，你投 6 分，本轮得 7 分。</span></div>`);
   return
 }
  const {maps,teams,colors,marks,tableCount,countFor}=Ice,records=[];
 const badge=t=>`<span class="team-tag" style="--team:${colors[t]}"><i aria-hidden="true">${marks[t]}</i>${teams[t]}</span>`;
 const scene=touch=>`<canvas class="stagepic rink ${touch?'touch':''}" aria-label="${touch?'瞄准冰面':'本桌回放'}"></canvas>`;
 const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let board,cv,aim,run,lastBuzz=-1000;
 function buzz(ms){
   if(document.hidden||reduce()||performance.now()-lastBuzz<145)return;
   try{navigator.vibrate?.(ms);lastBuzz=performance.now()}catch{}
 }
 function paint(time=-1){
  const g=ctx(cv,640,600),{r,R,goals,stones,me}=board,playing=time>=0,f=Math.floor(time),own=stones[me]?.t;
  const last=playing&&f===run.frames.length-1,quiet=reduce();
  const events=playing&&!last?run.hits.filter(h=>h.f<=time&&time-h.f<23):[];
  const pos=i=>{
   if(!playing)return stones[i].p;
   const [x,y]=run.frames[f][i],[u,v]=run.frames[Math.min(f+1,run.frames.length-1)][i];
   return [x+(u-x)*(time-f),y+(v-y)*(time-f)]
  };
  const paper=g.createLinearGradient(0,0,0,600);paper.addColorStop(0,'#f1fbfa');paper.addColorStop(1,'#d3eeed');
  rect(g,0,0,640,600,22,paper);g.save();
  const hit=events.findLast(h=>h.i===me||h.j===me);
  if(!quiet&&hit){const d=time-hit.f,pulse=3.8*hit.power*Math.sin(d*1.6)*Math.max(0,1-d/12);g.translate(hit.nx*pulse,hit.ny*pulse)}
  g.lineWidth=2;g.strokeStyle='#aecfd3';g.beginPath();g.roundRect(8,8,624,584,16);g.stroke();
  g.save();g.beginPath();g.setLineDash([8,10]);g.moveTo(320,15);g.lineTo(320,585);g.moveTo(15,300);g.lineTo(625,300);g.stroke();g.restore();
  for(let x=32;x<640;x+=48)for(let y=36;y<600;y+=48)circle(g,x,y,1.4,'#b4d8d8');
  // 虚线压在圈的下层，瞄准远处时不会挡住途经的分数。
  if(!playing){
    g.save();g.beginPath();g.strokeStyle=colors[own];g.lineWidth=4;g.setLineDash([10,10]);g.moveTo(...stones[me].p);g.lineTo(...aim);g.stroke();g.restore()
  }
  goals.forEach(([x,y],i)=>{
    const on=!playing&&Math.hypot(aim[0]-x,aim[1]-y)<=R;
    if(on)circle(g,x,y,R+9,'#ffb44c38','#d78229',2);
    const prize=board.prizes?.[i]??2,fill=({2:'#c9ebde',4:'#ffe3a2',6:'#ffbc85',8:'#ff9892'})[prize];
    circle(g,x,y,R,'#fffdf5','#805638',2.8);circle(g,x,y,R*.82,fill);
    textAt(g,board.prizes?prize:i+1,x,y+1,32,'#452f23');
    if(board.prizes){circle(g,x-29,y-25,14,'#264744');textAt(g,'ABCDEF'[i],x-29,y-24,17,'#fffefa')}
  });
  if(!playing){
    circle(g,...aim,r,'#ffffff14',colors[own],3)
  }else stones.forEach((s,j)=>{
    const start=last?0:Math.max(0,f-27);
    g.beginPath();g.strokeStyle=colors[s.t]+(j===me?'a9':last?'42':'70');g.lineWidth=j===me?5:3;
    g.moveTo(...run.frames[start][j]);for(let k=start+1;k<=f;k+=2)g.lineTo(...run.frames[k][j]);g.lineTo(...pos(j));g.stroke()
  });
  stones.forEach((s,i)=>{
   const [x,y]=pos(i),c=s.t==null?'#758b90':colors[s.t],hot=events.findLast(h=>h.i===i||h.j===i);
   g.save();g.translate(x,y);
   if(hot&&!quiet){
     const angle=Math.atan2(hot.ny,hot.nx),v=Math.max(0,1-(time-hot.f)/10)*hot.power*.105;
     g.rotate(angle);g.scale(1-v,1+v);g.rotate(-angle)
   }
   circle(g,0,4,r,'#285b6230');circle(g,0,0,r,c,'#fff',3);circle(g,0,0,r-6,null,'#ffffff50',2);
   if(i===me)circle(g,0,0,r+5,null,'#153e37',4);
   g.beginPath();g.arc(0,0,r-9,3.8,5.05);g.lineWidth=3;g.strokeStyle='#ffffff9c';g.stroke();
   textAt(g,i===me?'我':s.t===null?'?':playing?String(i+1):marks[s.t],0,1,24,'#fff');
   g.restore();
   if(last&&run.scores[i]){
     const X=clamp(x+r*.73,16,624),Y=clamp(y-r*.73,16,584);
     circle(g,X,Y,16,'#ffdf83','#985e26',2);textAt(g,'+'+run.scores[i],X,Y,17,'#623910')
   }
  });
  for(const h of events){
    const t=(time-h.f)/23,color=h.same?'#067765':'#e67832';
    g.save();g.globalAlpha=(1-t)*.92;
    circle(g,h.x,h.y,quiet?17:6+(21+26*h.power)*Math.sqrt(t),null,color,3.6);
    if(!quiet)for(let i=0;i<8;i++){
      const a=Math.PI*.25*i+h.ny,d=10+(20+25*h.power)*Math.sqrt(t);
      g.strokeStyle=i%2?'white':color;g.lineWidth=4;
      g.beginPath();g.moveTo(h.x+Math.cos(a)*d,h.y+Math.sin(a)*d);g.lineTo(h.x+Math.cos(a)*(d+10),h.y+Math.sin(a)*(d+10));g.stroke()
    }
    g.restore()
  }
  g.restore()
 }

 const mine=r.color;
 if(r.stage==='prepare'){
   show(`${stamp('第 '+(r.round+1)+' / '+r.rounds+' 轮 · '+(r.table+1)+' 桌')}<h2>你在 ${badge(mine)} 队</h2><div class="ready-stones" style="--team:${colors[mine]}"><i>?</i><strong>我</strong><i>?</i></div><p>8 秒选落点，所有人同时发射。</p><div class="ice-formula"><b>全队人均分 ＋ 自己这壶的一半</b></div><div class="ice-legend"><b>进心得圈内分值</b><b>擦边得一半</b></div>`);
   return
 }
 if(r.stage==='aim'){
   board=r.board;aim=r.aim;
   let locked=r.locked;
   const pointTo=pt=>{
     if(locked||now()>=r.end)return;
     aim=pt;refresh();queueDraft(()=>aim,64,'aim',()=>({locked}))
   };
   function refresh(){
     paint();let ring=-1;
     all('[data-act^="ring:"]').forEach((b,i)=>{
       if(Math.hypot(aim[0]-board.goals[i][0],aim[1]-board.goals[i][1])<=board.R)ring=i;
       b.setAttribute('aria-pressed',ring===i);b.disabled=locked
     });
     const lock=q('[data-act=lock]');
     if(lock.getAttribute('aria-pressed')!==String(locked)){
       lock.setAttribute('aria-pressed',locked);
       lock.innerHTML=icon(locked?'check':'aim')+(locked?'解锁':'锁定')
     }
     q('#aimTip').classList.toggle('locked',locked);q('#aimTip').textContent=(locked?'已锁定 · ':'')+(ring>=0?'瞄准 '+(board.prizes?'ABCDEF'[ring]+' · '+board.prizes[ring]+' 分':(ring+1)+' 号圈'):'自由落点')+'　'+board.name
   }
   show(`${stamp(badge(mine)+' · '+(r.round+1)+'/'+r.rounds+' 轮 · '+(board.id+1)+' 桌')}${scene(true)}
     <div class="aim-row">${board.goals.map((_,i)=>btn('ring:'+i,board.prizes?'ABCDEF'[i]+' '+board.prizes[i]:i+1,'small')).join('')}${btn('lock','锁定','primary')}</div>
     <div id="aimTip" class="ice-call"></div>`,{
       ring:i=>pointTo(board.goals[+i]),lock:()=>{locked=!locked;queueDraft(()=>aim,0,'aim',()=>({locked}));flush?.();refresh();buzzOnce(14)}
     });
   cv=q('canvas');const touch=e=>pointTo(point(e,cv,640,600));
   drag(cv,touch,touch,()=>flush?.());refresh();return
 }
 const teamBoard=(ranks,team)=>`<div class="ice-ranks"><div><span>队伍</span><span>总分 / 人数</span><span>进心率</span><b>人均</b></div>
   ${ranks.map(o=>`<div class="${o.t===team?'my-team':''}">${badge(o.t)}<span>${o.raw} / ${o.n}</span><span>${(100*o.rate).toFixed(1)}%</span><b>${o.avg.toFixed(2)}</b></div>`).join('')}</div>`;
 const bump=(old,f)=>{
   const hit=run.hits.find(x=>x.f>old&&x.f<=f&&x.power>.24);
   if(!hit)return;
   const label=x=>x===board.me?'我':(x+1)+' 号';
   q('#impact').textContent=label(hit.i)+' 撞上了 '+label(hit.j);
   buzz(hit.i===board.me||hit.j===board.me?24:10)
 };
 if(r.stage==='sliding'){
   board=r.board;run=Ice.run(board,r.targets,true);
   show(`<header><span class="pill">第 ${r.round+1} / ${r.rounds} 轮</span><b>${badge(mine)} · 第 ${board.id+1} 桌</b></header>
     ${scene(false)}<div id="impact" class="note">同时出发！</div>`);
   cv=q('canvas');
   let frame=0;const last=run.frames.length-1;
   const step=()=>{
     const prev=frame;
     frame=clamp((now()-r.since)/Math.min(11,(r.end-r.since-300)/Math.max(1,last)),prev,last);
     bump(prev,frame);paint(frame);
     if(frame===last){
       const score=run.scores[board.me];
       q('#impact').textContent=!score?'这一壶没压圈':(run.land[board.me].center?'进心！':'擦边！')+'给队伍添了 '+score+' 分';
       return false
     }
   };
   if(step()!==false)loop(step);
   return
 }
 if(r.stage==='rest'){
   const row=r.ranks.find(o=>o.t===mine);
   show(`${stamp('第 '+(r.round+1)+' 轮 · 休息')}
     <div class="score-card ice-card"><div><span>${badge(mine)}队 · 本轮得分</span><strong>＋${points(r.gain)} 分</strong></div><div>我的累计<b>${points(r.total[r.me])} 分</b></div></div>
     <div class="ice-breakdown"><span>人均 ${points(row.avg)}</span><b>＋</b><span>我投 ${r.stone} ÷ 2</span><b>＝ ${points(r.gain)}</b></div>
     <div class="between"><b>个人第 ${myPlace()} 名</b><span class="muted">${r.stone?(r.landing?.center?'进心':'擦边'):'这一壶'} ${r.stone} 分</span></div>
     ${teamBoard(r.ranks,mine)}<p class="note">下轮重新分队，留意新队色。</p>`);
   return
 }
 const rounds=r.roundHistory;
 const brief=rounds.map(row=>{
   const b=row.boards.find(x=>x.stones.some(s=>s.person===r.me));
   const me=b.stones.findIndex(s=>s.person===r.me),team=b.stones[me].t;
   const line=row.ranks.find(x=>x.t===team);
   return {table:b.id,me,team,line,stone:row.scores[b.id][me],gain:row.gains?.[r.me]??line.avg}
 });
 let turn=rounds.length-1,table=0,frame=0,last=0,playing=false,speed=1;
 show(`<header><h2>${rounds.length} 轮结束</h2><span class="pill">第 ${myPlace()} 名</span></header>
    <div class="score-card"><div><small>我的累计</small><strong>${points(r.total[r.me])} 分</strong></div>
    <div>末轮 ＋${points(brief[turn].gain)}<b>${(100*r.centerRates[r.me]).toFixed(1)}% 进心</b></div></div>
    <div class="ice-rounds">${brief.map(({team,gain},j)=>btn('review:'+j,`<i>${j+1} 轮</i><b>+${points(gain)}</b>`,'one-round',`style="--team:${colors[team]}"`)).join('')}</div>
    <header id="replayHead"><b id="tableName"></b><div class="row">${rounds[0].boards.map((_,j)=>btn('table:'+j,'桌 '+(j+1),'small')).join('')}</div></header>
    ${scene(false)}<input aria-label="回放进度" type="range" min="0" step="1">
    <div class="grid3">${btn('pause','播放','primary')}${btn('slow','慢放')}${btn('hit','撞击瞬间')}</div>
    <p id="impact" class="note"></p><div id="slice" class="stack"></div>
    <details><summary>本桌每一壶</summary><div id="who" class="seats"></div></details>
    <h3>个人排名</h3>${ranking()}`,{
     review:i=>select(+i,brief[+i].table,true),table:i=>select(turn,+i,true),
     pause:()=>playing?pause():play(frame===last?0:frame),
     slow:()=>{speed=speed===1?.35:1;q('[data-act=slow]').textContent=speed===1?'慢放':'原速';play(frame===last?0:frame)},
     hit:()=>{const h=run.hits.filter(x=>x.i===board.me||x.j===board.me);const top=(h.length?h:run.hits).slice().sort((a,b)=>b.power-a.power)[0];if(top){speed=.35;q('[data-act=slow]').textContent='原速';play(Math.max(0,top.f-22))}}
   });
 cv=q('canvas');const slider=q('input'),toggle=q('[data-act=pause]');
 function summary(){
   const mine=brief[turn];
   q('#impact').textContent=board.me<0?'第 '+(table+1)+' 桌 · '+board.n+' 人':'我的壶 '+mine.stone+' 分 · 人均 '+points(mine.line.avg)+' · 本轮 ＋'+points(mine.gain)
 }
 function pause(){
   stop();playing=false;toggle.textContent=frame===last?'重放':'播放';
   if(frame===last)summary()
 }
 function play(from){
   const start=performance.now();playing=true;toggle.textContent='暂停';frame=from;slider.value=frame;
   q('#impact').textContent='第 '+(turn+1)+' 轮 · '+board.name;
   paint(frame);
   loop(t=>{
     const old=frame;frame=clamp(from+(t-start)*speed/11,from,last);
     bump(old,frame);paint(frame);slider.value=frame;
     if(frame===last){pause();return false}
   })
 }
 function select(j,k,auto=false){
   stop();turn=j;table=k;
   const row=rounds[j],info=brief[j];
   q('#tableName').textContent='第 '+(j+1)+' 轮';
   board={...row.boards[k],me:info.table===k?info.me:-1};run=Ice.run(board,row.aims[k],true);last=run.frames.length-1;
   slider.max=last;slider.oninput=()=>{frame=+slider.value;pause();paint(frame);if(frame!==last)q('#impact').textContent='第 '+(j+1)+' 轮 · '+board.name};
   all('[data-act^="table:"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===k));
   all('[data-act^="review:"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===j));
   q('[data-act=hit]').disabled=!run.hits.length;
   q('#who').innerHTML=board.stones.map((s,i)=>`<span class="seat"><b style="color:${colors[s.t]}">${i===board.me?'我':i+1} ${marks[s.t]}</b>${nick(s.person)}　${row.scores[k][i]} 分</span>`).join('');
   q('#slice').innerHTML=`<div class="between"><b>本轮我在 ${badge(info.team)} 队</b><span>第 ${info.table+1} 桌</span></div>
     ${row.gains?`<div class="ice-breakdown"><span>人均 ${points(info.line.avg)}</span><b>＋</b><span>我投 ${info.stone} ÷ 2</span><b>＝ ${points(info.gain)}</b></div>`:''}${teamBoard(row.ranks,info.team)}`;
   speed=1;q('[data-act=slow]').textContent='慢放';
   if(auto){
     const rect=cv.getBoundingClientRect();
     if(rect.bottom>innerHeight-60||rect.top<0)q('#replayHead').scrollIntoView({block:'start'});
     play(0)
   }else{frame=0;slider.value=0;pause();paint(0);q('#impact').textContent='点上方轮次或桌号，回看当时的碰撞。'}
 }
 select(turn,brief[turn].table)
}
function filmUI(){
 const {actors,paths,prop,mood,deal,scene}=Film;
 let at=0,mode='move',movie,hand;
 const values=()=>hand.map(({book,a,m,p,x,y,r,s,done})=>({a,m,p,x,y,r,s,done,lines:packInk(book.lines,1000)}));
 const queue=()=>queueDraft(values,410);
 const submit=()=>{clearTimeout(dirty);dirty=0;flush=null;send('submit',values())};
  function edit(){
   const f=hand[at],count=hand.filter(h=>h.done).length;
   f.styles??=[];
   const tabs=[['a','主角',actors],['m','表情',mood],['p','道具',prop]];
   const slider=(k,title,lo,hi,step,v)=>`<label class="smalltip">${title} <output>${v}</output><input type="range" data-key="${k}" min="${lo}" max="${hi}" step="${step}" value="${v}"></label>`;
   show(`<header><span class="pill">底片 ${String.fromCharCode(65+at)} · 已完成 ${count} / ${hand.length}</span>${gbutton('done',count===hand.length?'交片':count===hand.length-1&&!f.done?'定稿，交片':'定稿，下一张','primary')}</header>
   ${Pad.ui()}
   <div class="row compact">${gbutton('move','拖主角','small')}${gbutton('ink','画几笔','small')}${gbutton('undo','回到淡影','small')}</div>
   <div class="look-tabs">${tabs.map(([k,title,list])=>gbutton('openLook:'+k,`<small>${title}</small><b data-look="${k}">${list[f[k]]}</b>`)).join('')}</div>
   <div class="row compact">${gbutton('costume','抽套造型','small')}${gbutton('revert','换回去','small',f.styles.length?'':'disabled')}<span id="look" role="status" class="smalltip"></span></div>
   <details class="tailor"><summary>旋转和大小</summary>
   <div class="grid2">${slider('r','旋转 °',0,359,1,f.r)}${slider('s','大小 ×',.5,1.8,.05,f.s)}</div></details>
   <dialog class="closet" aria-label="调整造型">
     <div class="closet-head"><canvas width="140" height="140" aria-hidden="true"></canvas><b tabindex="-1" autofocus aria-live="polite" aria-atomic="true"></b><button type="button" class="game-btn primary" data-close>完成</button></div>
     <div class="look-tabs">${tabs.map(([k,t])=>`<button type="button" data-tab="${k}">${t}</button>`).join('')}</div>
     <div class="looks" data-scroll></div>
   </dialog>
   <div class="row compact film-cards">${hand.map((x,i)=>gbutton('card:'+i,(x.done?'✓ ':'')+String.fromCharCode(65+i),'small','aria-pressed="'+(i===at)+'"')).join('')}</div>`,{
     openLook:k=>openLook(k),
     costume:()=>{
       const {a,m,p}=f,next=Film.dress(f,f.styles.map(o=>o.a));
       f.styles.push({a,m,p});if(f.styles.length>12)f.styles.shift();dress(next)
     },
     revert:()=>{if(f.styles.length)dress(f.styles.pop())},
     card:i=>{at=+i;edit()},move:()=>set('move'),ink:()=>set('ink'),
     undo:()=>{Object.assign(f,{x:f.ref.x,y:f.ref.y,r:f.ref.r,s:1});queue();edit()},
     done:()=>{f.done=true;const next=hand.findIndex(o=>!o.done);if(next<0)submit();else{at=next;queue();edit()}}
   });
   const box=q('.closet'),grid=box.querySelector('.looks');
   // 手指离开列表边缘时不把滚动传给背景。单击和列表内的原生惯性仍交给浏览器。
   let openKey='',lastY=0;
   box.addEventListener('touchstart',e=>{lastY=e.touches[0].clientY},{passive:true});
   box.addEventListener('touchmove',e=>{
     if(e.touches.length!==1)return;
     const y=e.touches[0].clientY,dy=y-lastY;lastY=y;
     const limit=grid.scrollHeight-grid.clientHeight;
     if(e.cancelable&&(!grid.contains(e.target)||(dy>0&&grid.scrollTop<=0)||(dy<0&&grid.scrollTop>=limit-1)))e.preventDefault()
   },{passive:false});
   function thumb(cv,values){
     const g=ctx(cv,100,100);
     Film.actor(g,{...values,x:50,y:54,r:0,s:.63})
   }
   function preview(){
     thumb(box.querySelector('canvas'),f);
     const title=box.querySelector('.closet-head b'),names=[actors[f.a],mood[f.m],prop[f.p]];
     if(title.getAttribute('aria-label')!==names.join('，')){
       title.setAttribute('aria-label',names.join('，'));
       title.innerHTML=names.map(x=>'<span>'+esc(x)+'</span>').join('')
     }
     grid.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===f[openKey]))
   }
   function openLook(k){
     if(box.open&&openKey===k)return;
     openKey=k;
     const list=tabs.find(x=>x[0]===k)[2];
     box.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===k));
     grid.innerHTML=list.map((name,i)=>`<button type="button" aria-label="${name}" data-style="${i}"><canvas aria-hidden="true"></canvas><span>${name}</span></button>`).join('');
     grid.querySelectorAll('canvas').forEach((cv,i)=>thumb(cv,{a:f.a,m:f.m,p:f.p,[k]:i}));
     preview();
     if(!box.open)box.showModal();
     const chosen=grid.querySelector('[aria-pressed=true]');
     grid.scrollTop=0;
     if(chosen){
       const end=chosen.getBoundingClientRect().bottom-grid.getBoundingClientRect().top;
       if(end>grid.clientHeight-4)grid.scrollTop=Math.max(0,Math.ceil(end-grid.clientHeight+4))
     }
   }
   box.querySelector('[data-close]').onclick=()=>box.close();
   box.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>openLook(b.dataset.tab));
   grid.onclick=e=>{
     const b=e.target.closest('button');if(!b||+b.dataset.style===f[openKey])return;
     const {a,m,p}=f;f.styles.push({a,m,p});if(f.styles.length>12)f.styles.shift();
     dress({[openKey]:+b.dataset.style});preview();
     if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
       box.querySelector('.closet-head canvas').animate?.([{transform:'scale(.95)'},{transform:'scale(1.055) rotate(-3deg)'},{transform:'none'}],{duration:195,easing:'ease-out'})
   };
   function dress(values){
     Object.assign(f,values);q('#look').textContent='';
     tabs.forEach(([k,t,list])=>q('[data-look='+k+']').textContent=list[f[k]]);
     q('[data-act=revert]').disabled=!f.styles.length;
     all('select[data-key]').forEach(b=>b.value=f[b.dataset.key]);pad.refresh();queue();
     if(!reduced())q('#look').animate?.([{opacity:.18,transform:'translateY(4px)'},{opacity:1,transform:'none'}],180)
   }
   const pad=Pad.board(q('.pad').parentElement,f.book,queue,cv=>scene(cv,f,true),()=>true,queue);
   function set(k){mode=k;q('.instruments').hidden=k==='move';for(const key of ['move','ink'])q('[data-act='+key+']').setAttribute('aria-pressed',k===key)}
   let dx=0,dy=0;
   pad.setMove(()=>mode==='move',e=>{let [x,y]=point(e,pad.cv,600,420);
     if(e.type==='pointerdown'){
       const held=Math.hypot(x-f.x,y-f.y)<68*f.s;
       dx=held?f.x-x:0;dy=held?f.y-y:0
     }
     x+=dx;y+=dy;f.x=clamp(x,20,580);f.y=clamp(y,20,400);queue()},queue);
   set(mode);
   all('[data-key]').forEach(b=>b.oninput=()=>{f[b.dataset.key]=+b.value;if(b.type==='range')b.parentNode.querySelector('output').textContent=b.value;if(b.tagName==="SELECT")q("#look").textContent="";pad.refresh();queue()})
 }

  function watch(){
   const L=movie.length,cuts=hand.map(f=>movie.indexOf(f)).sort((a,b)=>a-b);
   let i=0,playing=false;
   show(`<header><span class="pill">${L} 帧 · 24 帧 / 秒</span><b id="where"></b></header>
   <canvas class="gameimg"></canvas><div aria-hidden="true" class="film-track"><b></b>${cuts.map(p=>`<i style="left:${p*100/(L-1)}%"></i>`).join("")}</div><input aria-label="逐帧翻看" type="range" min="0" max="${L-1}">
   <div class="transport">${gbutton('pause','暂停','primary')}${gbutton('back','前一帧')}${gbutton('next','后一帧')}</div>
   ${gbutton('mine','我抽到的位置')}
`,{
     mine:()=>seek(cuts.find(p=>p>i)??cuts[0]),pause:()=>playing?pause():play(i===L-1?0:i),
     back:()=>seek(Math.max(0,i-1)),next:()=>seek(Math.min(L-1,i+1))
   });
   const cv=q('canvas'),button=q('[data-act=pause]'),slider=q('input'),who=q('#where'),prev=q('[data-act=back]'),next=q('[data-act=next]');
   const track=q('.film-track');function atFrame(x){
     i=x;scene(cv,movie[x]);slider.value=x;
     track.style.setProperty('--play',x/(L-1));who.classList.toggle('ownframe',movie[x].who===r.me);who.textContent=(x+1)+' / '+L+' · '+label(movie[x].who);
     prev.disabled=!i;next.disabled=i===L-1
   }
   function pause(){stop();playing=false;button.textContent=i===L-1?'重放':'播放'}
   function seek(x){atFrame(x);pause()}
   function play(start){
     const now=performance.now();button.textContent='暂停';playing=true;atFrame(start);
     loop(t=>{
       const v=start+Math.floor(Math.max(0,t-now)*24/1000);
       if(v>=L){if(i!==L-1)atFrame(L-1);pause();return false}
       if(v!==i)atFrame(v)
     })
   }
   slider.oninput=()=>seek(+slider.value);play(0)
 }

 if(r.stage==='edit'){
   hand=r.hand.map(f=>({...f,book:{...Pad.blank(),...f.book}}));at=Math.max(0,hand.findIndex(f=>!f.done));edit()
 }else{movie=r.movie;hand=movie.filter(f=>f.who===r.me);watch()}
}
function turnTrack(j){
 return `<div class="relay-track" aria-label="第 ${j+1} 页，共 5 页">${['起句','画图','猜句','画图','猜句'].map((s,i)=>`<span class="${i===j?'here':i<j?'past':''}">${s}</span>`).join('')}</div>`
}
function relayUI(){
 const draw=(cv,f)=>Pad.page(cv,f.lines||[]);
 if(r.stage==='page'){
   const j=r.round,d=r.draft,prev=r.previous;
   const label='第 '+(j+1)+' / 5 页 · '+(!j?'起一句':j%2?'接着画':'猜一句');
   const card=prev?.empty?'<p class="note">上一页留白了，随你发挥。</p>':prev?.lines?'<canvas class="gameimg demo-mini"></canvas>':prev?.txt?`<div class="book-text">${esc(prev.txt)}</div>`:'';
   if(j%2){
     const book=Pad.blank();book.lines=d.lines||[];
     show(`<header class="relay-draw"><span class="pill">第 ${j+1} / 5 页</span>${clockBadge()}${btn('send','往下传'+icon('send'),'primary small')}</header>${bar(1)}${turnTrack(j)}${card}${Pad.ui()}`,{send:()=>submit(packInk(book.lines))});
     const queue=()=>queueDraft(()=>packInk(book.lines),190);
     Pad.board(q('.panel'),book,queue,null,()=>now()<r.end,queue)
   }else{
     writeBox(label,turnTrack(j)+card,j?'刚才的画里发生了什么？':'一样东西，加一个动作。',j?'我看像是……':'比如，月亮在吃面条',d.txt);
     if(prev?.lines)draw(q('canvas'),prev)
   }
   return
 }
 let b=r.me,step=1;
 const mine=r.books.flatMap((book,i)=>book.some(p=>p.p===r.me)?[i]:[]);
 function showBook(){
   const pages=r.books[b].slice(0,step);
   show(`<header><b>翻翻全班的画册</b><select class="fit" aria-label="画册">${opts(roster,b)}</select></header>
     ${btn('find','找我参与的 · '+mine.length+' 本','small')}${turnTrack(step-1)}
     ${pages.map((f,j)=>`<div class="stack relay-leaf ${j===step-1?'latest':''}" id="page${j}"><b>${j+1} · ${nick(f.p)}${f.p===r.me?' <span class="pill">我</span>':''}</b>${f.lines?`<canvas class="gameimg" data-page="${j}"></canvas>`:`<div class="book-text">${esc(f.txt||'（这一页空着）')}</div>`}</div>`).join('')}
     <div class="grid2">${btn('all',step===5?'从头翻':'一次看完')}${btn('next',step===5?'下一本':'翻下一页','primary')}</div>`,{
       find:()=>{
         b=mine[(mine.indexOf(b)+1)%mine.length];step=5;showBook();
         q('#page'+r.books[b].findIndex(p=>p.p===r.me)).scrollIntoView({block:'center'})
       },
       all:()=>{step=step===5?1:5;showBook();q('#page0').scrollIntoView({block:'nearest'})},
       next:()=>{if(++step>5){step=1;b=(b+1)%r.books.length}showBook();q(step===1?'header':'.relay-leaf.latest').scrollIntoView({block:step===1?'start':'center'})}
     });
   q('select').onchange=e=>{b=+e.target.value;step=1;showBook()};
   all('canvas').forEach(cv=>draw(cv,pages[+cv.dataset.page]))
 }
 showBook()
}


// 对追加的坐标做一次短插值。撤销、擦除、断线后重入会直接显示服务器上的完整画稿。
function liveInk(cv){
 let seen=null,last=0;
 const count=lines=>lines.reduce((sum,line)=>sum+line.p.length,0);
 return lines=>{
   if(seen===lines)return;
   const total=count(lines),from=seen?count(seen):0,ts=performance.now();
   const continued=seen&&total>from&&lines.length>=seen.length&&seen.every((s,i)=>{
     const next=lines[i],last=s.p.length-1;
     return next.c===s.c&&next.w===s.w&&next.p.length>last&&s.p[last][0]===next.p[last][0]&&s.p[last][1]===next.p[last][1]
   });
   const ms=Math.min(135,Math.max(45,(ts-last)*.82)),old=seen;last=ts;seen=lines;
   if(!reduced()&&r.people[r.artist].bot&&from===total&&total&&old.length===lines.length){
     const tip=lines.at(-1),[x,y]=old.at(-1).p.at(-1),[toX,toY]=tip.p.at(-1);
     if(x===toX&&y===toY)return;
     loop(t=>{
       const f=clamp((t-ts)/ms,0,1),p=tip.p.slice(0,-1);
       p.push([x+(toX-x)*f,y+(toY-y)*f]);
       Pad.page(cv,[...lines.slice(0,-1),{...tip,p}]);
       return f<1
     });
     return
   }
   if(!continued||reduced()||total-from>950){stop();Pad.page(cv,lines);return}
   loop(t=>{
     const f=clamp((t-ts)/ms,0,1);
     let n=Math.round(from+(total-from)*f);
     const g=Pad.page(cv,[]);
     for(const line of lines){
       if(n<=0)break;
       Pad.stroke(g,line,Math.min(1,n/line.p.length));n-=line.p.length
     }
     return f<1
   })
 }
}
function sketchUI(){
 const me=r.me===r.artist,round=r.round+1,title=round+' / '+r.people.length+' · '+(me?'你':nick(r.artist))+' 画';
 if(r.stage==='pick'){
   show(`${stamp(title)}<h2>${me?'想画哪一个？':'画手正在挑词…'}</h2><p class="muted">只画图，不写字。猜中后请保密。</p>${me?r.words.map((x,i)=>btn('pick:'+i,esc(x))).join(''):svg(catalog.find(x=>x[0]==='draw'))}
     <div class="draw-rules"><b>第一 30 分 · 第二 18 分 · 第三 12 分</b>
       <span>之后猜中也有 6 分。只差一人没猜中，画手拿满 36 分。</span>
       <strong>全猜中或没人中，全员 0 分。</strong></div>`,{pick:i=>send('pick',+i)});
   return
 }
 if(r.stage==='paint'){
   const header=stamp(title)+`<div class="between paint-topic"><b id="hint">${me||r.won?esc(r.word):r.hint}</b><span class="muted" id="guessed"></span>${me&&!r.finishing?btn('end','收笔','small primary'):''}</div><span class="pace-tip" id="pace"></span>`;
   if(me&&!r.finishing){
     const book=Pad.blank();book.lines=r.lines;
     show(header+Pad.ui(),{end:()=>submit(packInk(book.lines))});
     const queue=()=>queueDraft(()=>packInk(book.lines),130);
     Pad.board(q('.panel'),book,queue,null,()=>now()<r.end,queue)
   }else{
     show(header+`<canvas class="gameimg" aria-label="画手的画"></canvas>`+
       (r.won?`<div class="note">${me?'已收笔，等大家猜完。':('猜中了！暂得 '+r.gain+' 分，全中则归零。')}</div>`:
        `<form id="typeGuess" class="row"><input class="fit" enterkeyhint="send" autocomplete="off" aria-label="你的猜测" maxlength="24" placeholder="你猜这是什么？" required><button class="game-btn primary">猜 ${icon('send')}</button></form><p id="wrong" class="muted"></p>${r.people.every((p,i)=>p.bot||i===r.me)?act('giveup','没猜出来，揭晓','small quiet'):''}`));
     if(!r.won){
       const box=q('#typeGuess input'),p=q('#wrong'),ime=composing(box);
       box.addEventListener('input',()=>p.textContent='');
       q('#typeGuess').addEventListener('pointerdown',e=>{
         if(e.target.closest('button')&&document.activeElement===box&&!ime())e.preventDefault()
       });
       q('#typeGuess').onsubmit=e=>{
         e.preventDefault();const word=box.value.trim(),submit=q('#typeGuess button');
         if(ime()||submit.disabled)return;
         if(!word){p.textContent='先写下你的猜测';box.focus();return}
         submit.disabled=true;box.focus();
         send('guess',word,res=>{
           if(res?.miss){
             buzzOnce(9);p.textContent='没猜中「'+word+'」，再试试。';
             if(!ime()&&box.value.trim()===word)box.value='';
             if(!reduced())p.animate?.([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],180)
           }else if(res?.correct)buzzOnce(18)
         }).finally(()=>{submit.disabled=false})
       }
     }
   }
   const paint=liveInk(q('canvas'));
   refreshPart=()=>{
     if(!me||r.finishing)paint(r.lines);
     if(!me&&!r.won)q('#hint').textContent=r.hint;
     q('#guessed').textContent=r.guessed+' / '+(r.people.length-1)+' 人猜中';
     const left=r.people.length-1-r.guessed;
     const pace=q('#pace');
     pace.classList.toggle('one-left',left===1);
     pace.textContent=left===1?'只差一人！画手暂得 36 分，全中则本轮全员 0 分。':
       r.guessed>=r.threshold?(me?'画手暂得 '+r.gain+' 分 · ':'')+'最后 10 秒，全中则本轮全员 0 分':
       r.guessed?(me?'暂得 '+r.gain+' 分 · ':'')+'再中 '+(r.threshold-r.guessed)+' 人，最多剩 10 秒':'首中后最多 30 秒 · '+r.threshold+' 人猜中后最多 10 秒'
   };
   return
 }
 const log=r.logs.at(-1);
 show(`${r.stage==='answer'?stamp('下一位画手 · '+(r.nextArtist===r.me?'你':nick(r.nextArtist))):''}<header><h2>${nick(r.artist)} 画了「${esc(log.word)}」</h2><b class="turn-score">＋${log.bonus[r.me]} 分</b></header>
   <div class="draw-payout${log.voided?' no-award':''}">${log.voided?(log.num?'全部猜中':'无人猜中')+'，本轮全员 0 分':(log.first!=null?nick(log.first)+' 第一个猜中 · ':'')+'画手 ＋'+log.bonus[log.artist]+' 分'}</div>
   <canvas class="gameimg"></canvas><div class="between review-ink"><b>${log.num} 人猜中</b>${r.instant?btn('first','猜中的那一笔','small'):''}${btn('again','重看画法','small')}</div>
   ${r.stage==='result'?'<h3>全场成绩</h3>'+ranking():''}
   <details><summary>前面的画题</summary>${r.logs.map(x=>`<p>${nick(x.artist)} · ${esc(x.word)} · ${x.num} 人猜中 · ${x.voided?'整轮 0 分':'我 ＋'+x.bonus[r.me]}</p>`).join('')}</details>`,{
     first:(_,b)=>{stop();const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);Pad.page(q('canvas'),on?r.instant:r.lines)},
     again:()=>{const begin=performance.now();q('[data-act=first]')?.setAttribute('aria-pressed','false');loop(t=>{const f=clamp((t-begin)/2600,0,1);Pad.page(q('canvas'),r.lines,f);return f<1})}
   });
 Pad.page(q('canvas'),r.lines)
}
// 保留这一关已经画好的答案。把原画布放进结果页，不重抽题，也不复制带监听的按钮。
function showLastBoard(){
 const wrap=q('.flash-echo');
 if(!wrap||!lastBoard||lastBoard.round!==r.round||lastBoard.code!==r.code||lastBoard.k!==r.k||
    ![lastBoard.phase,lastBoard.phase+1].includes(r.phase)){if(wrap)wrap.hidden=true;return}
 const node=lastBoard.node;
 node.inert=true;node.setAttribute('aria-label','本关答案');wrap.replaceChildren(node)
}
function flashUI(){
 const k=r.k,title=Glance.names[k],tally=r.total[r.me];
 const place=x=>x.rank?'第 '+x.rank+' 名 · ＋'+x.score+' 分':x.score?'＋'+x.score+' 分':'本关 0 分';
 if(r.stage==='read'){
   const rules=k===6?'按顺序从'+(r.ascending?' 1 点到 25':' 25 点到 1')+'。点错一次扣半秒。':Glance.rules[k];
   show(`${stamp('第 '+(r.round+1)+' / 15 关')}<div class="prompt-card"><span>${title}</span><h2>${rules}</h2>${k===13?'<div class="example-turn">↗　→　↓<br>右上、右、下</div>':''}</div><p class="counter-hint">${Glance.timed(k)?'表现相同时，用时短的排前面':'这一关只看表现'} · 失误 0 分</p>`);
   return
 }
 if(r.stage==='flash'){
   if(r.done||r.open){
     const a=r.mine;
     show(`<h3>${title}</h3><div class="pop"><b>${a?'已交卷，等大家一起排名':'本关已经打开过'}</b></div><p>${esc(a?.message||'本关没有补考，等下一关一起出发。')}</p><div class="flash-echo"></div><p class="muted" id="waiting"></p>`);
     showLastBoard();
     refreshPart=()=>q('#waiting').textContent='还有 '+(r.people.length-r.count)+' 人在玩';return
   }
   show(`<h3>${title}</h3>`);
   const phase=r.phase;
   send('open',null,reply=>{
     if(!reply||r?.phase!==phase)return;
     let game;
     game=startFlash({...reply.cfg,q,document,score:tally,show:content=>show(content,{
        tap:v=>{if(k!==7)game.send('tap',+v)},
        go:()=>game.send('go',Number(q('input[type=range]')?.value||0))
     })});
     const t0=performance.now();
     let sent=false;
     const sync=()=>{
       if(sent||phase!==r?.phase)return false;
       game.advance(Math.max(0,Math.floor(performance.now()-t0)));
       if(game.result){
         sent=true;
         const node=q('#arena');
         if(node&&![8,11,18].includes(k))lastBoard={node,k,code:r.code,round:r.round,phase};
         send('submit',game.events,null,{key:reply.key});
         return false
       }
       return true
     };
     loop(sync);
     const wake=setInterval(sync,140);
     dispose=()=>clearInterval(wake)
   });
   return
 }
 const x=r.logs.at(-1);
 if(r.stage==='answer'){
   show(`${stamp('第 '+(r.round+1)+' 关 · '+title)}<h2 class="grade">${place(x)}</h2>
      <div class="scores-rail">${seq(15,j=>`<i class="${j===r.round?'current':''}" style="--height:${r.logs[j]?Math.max(6,r.logs[j].score):0}%"></i>`).join('')}</div>
      <p>${esc(x.message)}</p><div class="flash-echo"></div><div class="note between"><b>累计 ${tally} 分 · 第 ${myPlace()} 名</b></div>`);
   showLastBoard();return
 }
 show(`<h2>十五关，谁的眼最准？</h2><p>最后一关 · ${place(x)}</p>
   ${ranking()}<h3>我的十五关</h3>${r.logs.map((x,j)=>`<details><summary>${Glance.names[x.k]}　${place(x)}</summary>${esc(x.message)}${j===r.round?'<div class="flash-echo"></div>':''}</details>`).join('')}`);
 showLastBoard()
}
function resume(){
  if(!practice){reopenAt=0;syncStream()}
  poll(true)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){flush?.(true);closeStream()}else resume()});
window.addEventListener('pagehide',()=>{flush?.(true);closeStream()});
window.addEventListener('pageshow',resume);
window.addEventListener('online',resume);
function heartbeat(){
 if(!document.hidden){syncStream();poll()}
 if(practice)return;
 const interval=!user?4500:live?.readyState===1?(r?.end?1600:3000):r?.stage==='paint'?350:760;
 setTimeout(heartbeat,interval+Math.random()*100)
}
heartbeat();
