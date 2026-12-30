'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const {rules}=require('./shared.cjs');
const {seq,shuffle,pick,Deck,Ice,PenSet,Glance,Relay,Film,tally}=rules;
const emoji=require('./emoji.cjs'),recess=require('./recess.cjs'),bots=require('./bots.cjs'), {judge}=require('./judge.cjs');
const check=(ok,message='操作无效')=>{if(!ok)throw new RangeError(message)};
const index=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
function line(x,n=70){
  check(typeof x==='string'&&x.length<=n,'文字太长了');
  return x.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim()
}
function nickname(v){
  const msg='请填 1～12 个字的名称';
  check(typeof v==='string',msg);
  const name=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
  check(Array.from(name).length<=12&&/[^\p{Z}\p{C}\p{M}\u2800\u3164\uffa0]/u.test(name),msg);
  return name
}
function ink(lines,max=5200){
  check(Array.isArray(lines)&&lines.length<=380,'笔画太多了');
  let size=0;
  return lines.map(l=>{
    check(l&&typeof l.c==='string'&&/^#[0-9a-f]{6}$/i.test(l.c)&&[3.4,7,15].includes(l.w),'画笔不正确');
    check(Array.isArray(l.p)&&l.p.length>0&&(size+=l.p.length)<=max,'画稿太大，请少画几笔');
    const p=l.p.map(a=>{
      check(Array.isArray(a)&&a.length===2&&bounded(a[0],0,600)&&bounded(a[1],0,420));
      return a.map(Math.round)
    });
    return {c:l.c,w:l.w,p}
  })
}
function create(code,user,now,selected=null){
  nickname(user.nick);
  return {code,selected,host:user.id,people:[user],phase:1,stage:'lobby',since:now,end:0,history:{},g:null}
}
function fill(r,size){
  const humans=r.people.filter(p=>!p.bot);
  check(Number.isInteger(size)&&size>=humans.length&&size<=30,'总人数不能比真人少，也不能超过 30 人');
  const out=r.people.slice();
  while(out.length>size)out.splice(out.findLastIndex(p=>p.bot),1);
  const names=shuffle(rules.classmates.filter(name=>!out.some(p=>p.nick===name)));
  while(out.length<size)out.push({id:'bot-'+randomBytes(6).toString('hex'),nick:names.pop(),bot:true});
  r.people=out
}
function join(r,user){
  nickname(user.nick);
  if(r.people.some(p=>p.id===user.id))return;
  check(r.stage==='lobby','正在游戏，请等房主回到大厅再加入');
  const bot=r.people.findIndex(p=>p.bot);
  check(r.people.length<30||bot>=0,'这间房已经有 30 位真人了');
  if(bot>=0)r.people[bot]=user;else r.people.push(user)
}
const scored=['emoji','lunch','draw','estimate','major','curl'];
// 用 2×lcm(1..30) 作为 100 分。并列名次的中点也能精确表示，只在发送结果时取两位小数。
const SCALE=4658179125600;
const showPoints=units=>Math.round(units/SCALE*10000)/100;
function award(total,secondary=[]){
 const n=total.length;
 check(n>=8&&n<=30&&total.every(v=>Number.isFinite(v)&&v>=0));
 if(!total.some(Boolean))return Array(n).fill(0);
 const order=total.map((v,i)=>({i,v,t:secondary[i]||0})).sort((a,b)=>b.v-a.v||b.t-a.t);
 const units=Array(n);
 for(let j=0;j<n;){
   let k=j;
   while(k+1<n&&order[k+1].v===order[j].v&&order[k+1].t===order[j].t)k++;
   const val=(2*(n-1)-j-k)*(SCALE/(2*(n-1)));
   for(let h=j;h<=k;h++)units[order[h].i]=val;
   j=k+1
 }
 return units
}
function overall(r){
 const rows=r.people.map(p=>{
   const entries=scored.map(id=>r.records?.[id]?.[p.id]).filter(row=>row?.played);
   if(!entries.length)return null;
   return {games:entries.reduce((s,x)=>s+x.played,0),score:showPoints(entries.reduce((s,x)=>s+x.points,0))}
 });
 return rows.some(Boolean)?rows:null
}
// 每款每次完整结算只记一次。账目按账号或脚本座位的内部 ID 存放，重名、换座都不会串分。
function bookScores(r){
  const g=r.g;
  if(!g||!scored.includes(g.id)||g.posted)return;
  r.records??={};
  const entries=r.records[g.id]??={};
  const won=award(g.id==='curl'?g.units:g.total,g.id==='curl'?g.centerUnits:[]);
  g.earned=won.map(showPoints);
  r.people.forEach(({id},i)=>{
    const row=entries[id]??={games:0,score:0,extra:0,count:0};
    row.games++;row.played=(row.played||0)+1;row.points=(row.points||0)+won[i];
    if(g.id==='curl'){
      const units=row.units??0;
      row.units=units+g.units[i];
      row.score=row.units/ICE_UNIT;
      row.extra+=g.centerUnits[i];row.count+=g.logs.length*ICE_UNIT
    }else{
      row.score=Math.round((row.score+g.total[i])*100)/100;
    }
  });
  g.posted=true
}
function recordView(r,id){
  const rows=r.records?.[id];
  if(!rows)return null;
  const data=r.people.map(p=>rows[p.id]);
  return data.some(Boolean)?data.map(x=>x?{games:x.games,score:x.score,points:showPoints(x.points||0),ratio:x.count?x.extra/x.count:0}:null):null
}
function go(r,stage,t,ms=0){
  if(stage==='result')bookScores(r);
  r.stage=stage;r.phase++;r.since=t;r.end=ms?t+ms:0;
  r.done=r.people.map(p=>!!p.bot);r.revisions=r.people.map(()=>0)
}
// 1～30 的公倍数。队伍人数每轮不同，逐轮精确累加，展示才舍入。
const ICE_UNIT=2329089562800,ICE_ROUNDS=15;
function newIce(r,t){
  const g=r.g,n=r.people.length;
  g.match=Ice.setup(n,Deck.take('rink',seq(Ice.maps.length),{avoid:g.match?[g.match.k]:[]}));
  g.aims=g.match.boards.map(b=>bots.aim(b).map((a,i)=>r.people[b.stones[i].person].bot?a:Ice.defaultAim(b)));
  g.locks=Array(n).fill(false);
  go(r,'prepare',t,3000)
}
function launchIce(r,t){
  const g=r.g;
  if(g.logs.length!==g.round)throw Error('冰壶轮次不同步');
  const {ranks,leaders,runs}=Ice.play(g.match,g.aims,false);
  const boards=g.match.boards.map(({known,me,...b})=>b);
  const scores=runs.map(x=>x.scores);
  const record={boards,aims:g.aims,ranks,leaders,scores,land:runs.map(run=>run.land)};
  g.logs.push(record);
  go(r,'sliding',t,2750)
}
function settleIce(r,t){
  const g=r.g,record=g.logs[g.round],{boards,ranks,scores}=record;
  record.gains=Array(r.people.length).fill(0);
  boards.forEach((b,j)=>b.stones.forEach((s,k)=>{
    const team=ranks.find(l=>l.t===s.t),unit=ICE_UNIT/team.n;
    // 自己的壶先计入队伍总分，再单独加一半。奇数擦边分也能精确表示。
    const gain=team.raw*unit+scores[j][k]*(ICE_UNIT/2);
    record.gains[s.person]=gain/ICE_UNIT;
    g.units[s.person]+=gain;
    g.centerUnits[s.person]+=team.centers*unit;
    g.total[s.person]=g.units[s.person]/ICE_UNIT
  }));
  if(g.round+1===ICE_ROUNDS)go(r,'result',t);
  else go(r,'rest',t,5000)
}
function start(r,id,t){
  const n=r.people.length;
  check(rules.ids.includes(id)&&n>=8&&n<=30,'请先凑齐 8～30 人');
  rules.use(r.history);
  const g=r.g={id,round:0,total:Array(n).fill(0),logs:[]};
  if(id==='emoji')emoji.start(r,t,go);
  else if(id==='major'){
    g.deck=rules.voteRound();
    major(r,t)
  }else if(recess.active(id)){
    recess.start(r,t,go)
  }else if(id==='curl'){
    g.units=Array(n).fill(0);g.centerUnits=Array(n).fill(0);
    go(r,'iceIntro',t,12000)
  }else if(id==='chain'){
    const {books,owners}=Relay.make(n,5,'');
    g.owners=owners;g.books=books.map(()=>[]);
    g.leads=books.map(([p])=>p.txt||Relay.idea());
    page(r,t)
  }else if(id==='orange'){
    const all=Film.deal(n,Deck.take('trail',seq(Film.paths.length)),0).all;
    g.hands=r.people.map((p,i)=>{
      const cards=shuffle(all.flatMap((f,j)=>f.who===i?[j]:[]));
      if(p.bot)bots.costume(cards.map(j=>all[j]));
      else for(const j of cards)Object.assign(all[j],{a:0,m:0,p:0});
      return cards
    });
    g.frames=all;
    go(r,'edit',t)
  }else if(id==='draw'){
    g.order=shuffle(seq(n));pickRound(r,t)
  }else if(id==='estimate'){
    g.deck=Glance.mixed(r.history.flash||[]);g.rankUnits=Array(n).fill(0);
    g.ascending=Math.random()<.5;read(r,t)
  }
}
function major(r,t){
  const g=r.g,card=g.deck[g.round];
  const guesses=bots.majority(r.people.length,card.parts.length-1);
  g.choices=r.people.map((p,i)=>p.bot?guesses[i]:-1);
  go(r,'choose',t,15000)
}
function page(r,t){
  const g=r.g,j=g.round;
  g.drafts=g.books.map((book,b)=>{
    const p=g.owners[b][j];
    if(!r.people[p].bot)return {p,empty:true};
    return j?bots.relay(p,book):{p,txt:g.leads[p]}
  });
  go(r,'page',t,j%2?60000:25000)
}
function pickRound(r,t){
  const g=r.g;
  g.artist=g.order[g.round];
  const exclude=g.logs.map(x=>x.word);
  g.words=seq(3,()=>PenSet.take(exclude).name);
  go(r,'pick',t,10000);
  g.pickAt=r.people[g.artist].bot?t+1300:r.end
}
function drawRound(r,t,which){
  const g=r.g;
  g.word=g.words[which];g.lines=[];g.bonus=g.total.map(()=>0);g.won=g.total.map(()=>false);
  g.won[g.artist]=true;g.arrivals=[];
  g.plan=bots.guessPlan(r.people,g.artist);g.instant=null;g.lastHint=0;g.finishing=false;
  g.clock=120000;g.threshold=Math.ceil((r.people.length-1)/3);g.first=null;
  go(r,'paint',t,g.clock)
}
const getWord=g=>PenSet.words.find(w=>w.name===g.word);
function right(r,i,t){
  const g=r.g;
  if(g.won[i])return;
  if(t>=r.end)return;
  g.won[i]=true;
  const count=g.arrivals.push(i);
  g.bonus[i]=PenSet.guessPoints(count);
  if(count===1)g.first=i;
  const cap=count>=g.threshold?10000:30000;
  if(cap<g.clock){g.clock=cap;r.end=Math.min(r.end,t+cap)}
  if(!g.instant&&g.lines.length)g.instant=structuredClone(g.lines)
}
function read(r,t){
  const g=r.g;
  g.k=g.deck[g.round];r.history.flash=[...(r.history.flash||[]),g.k].slice(-15);
  go(r,'read',t,5000)
}
function flash(r,t){
  const g=r.g;
  g.cfg={k:g.k,seed:randomInt(4294967296),round:g.round,ascending:g.ascending};
  const result=judge(g.cfg,[],30000);
  g.opened={};g.answers=r.people.map(p=>p.bot?bots.flash(g.k,result.detail):null);
  go(r,'flash',t,Math.ceil(result.at)+1800)
}
function drawBonus(g){
  return PenSet.artistPoints(g.arrivals.length,g.won.length)
}
function resolve(r,t){
  const g=r.g,n=r.people.length;
  if(r.stage==='choose'){
    const card=g.deck[g.round],counts=tally(card.parts.length-1,g.choices);
    const max=Math.max(...counts);
    g.choices.forEach((x,i)=>{if(x>=0&&counts[x]===max)g.total[i]++});
    g.logs.push({...card,counts,choices:g.choices});go(r,'answer',t,5000)
  }else if(recess.active(g.id))recess.resolve(r,t,go);
  else if(r.stage==='iceIntro')newIce(r,t);
  else if(r.stage==='prepare')go(r,'aim',t,8000);
  else if(r.stage==='aim')launchIce(r,t);
  else if(r.stage==='sliding')settleIce(r,t);
  else if(r.stage==='rest'){g.round++;newIce(r,t)}
  else if(r.stage==='page'){
    g.books.forEach((book,b)=>book.push(g.drafts[b]));
    if(++g.round===5)go(r,'result',t);else page(r,t)
  }else if(r.stage==='edit')go(r,'result',t);
  else if(r.stage==='pick')drawRound(r,t,randomInt(3));
  else if(r.stage==='paint'){
    if(r.people[g.artist].bot)g.lines=bots.sketch(getWord(g),13500);
    const num=g.arrivals.length;
    const voided=num===0||num===n-1;
    if(voided)g.bonus.fill(0);
    else g.bonus[g.artist]=drawBonus(g);
    g.total=g.total.map((v,i)=>v+g.bonus[i]);
    g.logs.push({word:g.word,artist:g.artist,num,first:g.first,voided,bonus:g.bonus});
    go(r,g.round+1===n?'result':'answer',t,g.round+1===n?0:voided?2400:6000)
  }else if(r.stage==='read')flash(r,t);
  else if(r.stage==='flash'){
    const row=Glance.standings(g.k,g.answers);
    for(let i=0;i<n;i++){
      g.rankUnits[i]+=row[i].units;
      g.total[i]=Glance.value(g.rankUnits[i],n)
    }
    g.logs.push({k:g.k,row});
    go(r,g.round===14?'result':'answer',t,g.round===14?0:4000)
  }else if(r.stage==='answer'){
    g.round++;
    if(g.id==='draw')pickRound(r,t);
    else if(g.id==='estimate')read(r,t);
    else if(g.round<12)major(r,t);else go(r,'result',t)
  }else check(false)
}
function tick(r,t){
  if(!r.g)return false;
  rules.use(r.history);
  const g=r.g;
  if(g.id==='emoji')return emoji.tick(r,t,go);
  if(r.stage==='pick'&&t>=g.pickAt){resolve(r,t);return true}
  if(r.stage==='paint'){
    const elapsed=Math.min(t,r.end)-r.since;
    let changed=false;
    if(r.people[g.artist].bot){
      const strokes=bots.sketch(getWord(g),elapsed);
      if(JSON.stringify(g.lines)!==JSON.stringify(strokes)){g.lines=strokes;changed=true}
    }
    const length=bots.inkLength(g.lines);
    g.plan.map((plan,i)=>({plan,i})).filter(x=>x.plan&&!g.won[x.i]).sort((a,b)=>a.plan.delay-b.plan.delay).forEach(({plan,i})=>{
      if(plan.delay<=elapsed&&length>=plan.effort){
        const at=r.people[g.artist].bot?r.since+plan.delay:t;
        if(at<r.end){right(r,i,at);changed=true}
      }
    });
    const hint=elapsed>=85000||r.end-t<=10000?2:elapsed>=39000||r.end-t<=30000?1:0;
    if(hint!==g.lastHint){g.lastHint=hint;changed=true}
    if(t>=r.end||g.won.every(Boolean)){
      resolve(r,t);return true
    }
    return changed
  }
  if(r.end&&t>=r.end){resolve(r,t);return true}
  return false
}


function seat(g,i){
  const table=g.match.boards.findIndex(b=>b.stones.some(s=>s.person===i)),b=g.match.boards[table];
  return {table,b,pos:b.stones.findIndex(s=>s.person===i)}
}
function handData(f){
  const {a,m,p,x,y,r,s,done,ref,book}=f;
  return {a,m,p,x,y,r,s,done,ref,book:{lines:book.lines}}
}
function validateFrame(f){
  check(f&&index(f.a,Film.actors.length)&&index(f.m,Film.mood.length)&&index(f.p,Film.prop.length));
  check(bounded(f.x,0,600)&&bounded(f.y,0,420)&&bounded(f.r,0,360)&&bounded(f.s,.5,1.8));
  const {a,m,p,x,y,r,s}=f;
  return {a,m,p,x,y,r,s,done:f.done===true,book:{lines:ink(f.lines,1000)}}
}
function sheet(o){
  if(o.empty)return {p:o.p,empty:true};
  if(o.txt)return {p:o.p,txt:o.txt};
  return {p:o.p,lines:Relay.linesOf(o).map(l=>({c:l.c,w:l.w,p:l.p.map(x=>x.map(Math.round))}))}
}
function action(r,i,a,t){
  const {type,value:v}=a,g=r.g,s=r.stage,owner=r.host===r.people[i].id;
  check(!r.people[i].bot&&a.phase===r.phase,'这一步已经结束');
  rules.use(r.history);
  if(type==='transfer'){
    check(owner&&s==='lobby'&&index(v,r.people.length)&&v!==i&&!r.people[v].bot&&r.people[v].id===a.member,'请重新选择接任的同学');
    r.host=a.member;return
  }
  if(type==='lobby'){
    check(owner&&g);r.g=null;go(r,'lobby',t);return
  }
  if(type==='next'){
    check(owner&&s==='answer'&&g.id==='major');resolve(r,t);return
  }
  if(type==='finish'){
    check(owner&&s==='edit');resolve(r,t);return
  }
  if(type==='select'){
    check(owner&&s==='lobby'&&rules.ids.includes(v),'只有房主能在等候时换游戏');
    r.selected=v;return
  }
  if(type==='start'){
    check(owner&&['lobby','result'].includes(s));
    check(!r.selected||v===r.selected,'房间已换游戏，重新确认后再开始');
    start(r,v,t);return
  }
  if(s==='lobby'){
    check(owner);
    if(type==='fill')fill(r,v);
    else if(type==='remove'){
      check(index(v,r.people.length)&&v!==i&&r.people[v].id===a.member);r.people.splice(v,1)
    }else check(false);
    return
  }
  if(g.id==='emoji')return emoji.action(r,i,a,t);
  if(recess.active(g.id))return recess.action(r,i,a,t,go);
  const save=type==='draft';
  const tracks=save||type==='aim'||type==='submit'&&['paint','page','edit'].includes(s);
  if(tracks)check(Number.isSafeInteger(a.rev)&&a.rev>r.revisions[i],'这份草稿已过期，请刷新后查看最新进度');
  if(s==='aim'){
    check(type==='aim'&&Array.isArray(v)&&v.length===2&&bounded(v[0],0,640)&&bounded(v[1],0,600));
    const {table,pos}=seat(g,i);g.aims[table][pos]=v;g.locks??={};g.locks[i]=a.locked===true;r.revisions[i]=a.rev;return {quiet:true}
  }
  if(s==='pick'){
    check(type==='pick'&&i===g.artist&&index(v,3));
    drawRound(r,t,v);return
  }
  if(s==='paint'){
    check(t>=r.since&&t<r.end,'本轮画猜已结束');
    if(i===g.artist){
      check((save||type==='submit')&&!g.finishing);
      g.lines=ink(v);r.revisions[i]=a.rev;
      if(!save){
        g.finishing=true;
        // 收笔只固定画面。仅一位真人的排练局允许收笔直接看结果。
        if(r.people.every((p,j)=>p.bot||j===i)||g.won.every(Boolean))resolve(r,t)
      }
      return
    }
    if(type==='giveup'){
      check(!g.won[i]&&r.people.every((p,j)=>p.bot||j===i));
      resolve(r,t);return
    }
    check(type==='guess'&&!g.won[i]);
    const x=line(v,24);check(x);
    if(!PenSet.is(getWord(g),x))return {quiet:true,miss:true};
    right(r,i,t);
    if(g.won.every(Boolean))resolve(r,t);
    return {correct:true}
  }
  check(!r.done[i],'本轮已交卷');
  if(s==='flash'){
    if(type==='open'){
      check(!g.opened[i],'本关只开放一次');
      const key=randomBytes(16).toString('hex');
      g.opened[i]={key,at:t};
      return {quiet:true,key,cfg:g.cfg}
    }
    const token=g.opened[i];
    check(type==='submit'&&token&&token.key===a.key,'本关只开放一次');
    let result;
    try{result=judge(g.cfg,v,Math.min(30000,t-token.at+80))}catch{}
    check(result&&index(result.score,101)&&index(result.time,30001),'这次操作记录不完整');
    g.answers[i]=result
  }else if(s==='choose'){
    check(type==='submit'&&t>=r.since&&t<r.end&&index(v,g.deck[g.round].parts.length-1));
    g.choices[i]=v
  }else if(s==='page'){
    check(save||type==='submit');
    const b=g.owners.findIndex(x=>x[g.round]===i);
    const d=g.round%2?{p:i,lines:ink(v)}:{p:i,txt:line(v)};
    g.drafts[b]=(d.txt||d.lines?.length)?d:{p:i,empty:true}
  }else if(s==='edit'){
    check((save||type==='submit')&&Array.isArray(v)&&v.length===g.hands[i].length);
    const cards=v.map(validateFrame);
    check(save||cards.every(f=>f.done),'还有底片没定稿');
    g.hands[i].forEach((idx,j)=>Object.assign(g.frames[idx],cards[j]))
  }else check(false);
  if(tracks)r.revisions[i]=a.rev;
  if(save)return {quiet:true};
  r.done[i]=true;
  if(r.done.every(Boolean))resolve(r,t)
}
function view(r,i){
  const g=r.g,s=r.stage,host=r.people.findIndex(p=>p.id===r.host);
  const out={code:r.code,selected:r.selected,phase:r.phase,me:i,host,stage:s,since:r.since,end:r.end,
    people:r.people.map(({id,nick,bot})=>({nick,bot:!!bot,...(s==='lobby'&&i===host?{member:id}:{})}))};
  if(!g||s==='result'){
    out.overall=overall(r);
    out.credits=scored.flatMap(id=>{
      const row=r.records?.[id]?.[r.people[i].id];
      return row?.played?[{id,games:row.played,points:showPoints(row.points)}]:[]
    })
  }
  if(!g){
    out.records=Object.fromEntries(scored.map(id=>[id,recordView(r,id)]).filter(x=>x[1]));
    return out
  }
  if(s==='result'&&scored.includes(g.id)){out.record=recordView(r,g.id);out.earned=g.earned}
  Object.assign(out,{id:g.id,round:g.round,rev:r.revisions[i],total:g.total,done:r.done[i],count:r.done.filter(Boolean).length});
  if(g.id==='emoji')emoji.view(r,i,out);
  else if(recess.active(g.id))recess.view(r,i,out);
  else if(g.id==='major'){
    if(s==='choose'){out.card=g.deck[g.round];out.choice=g.choices[i]}
    else out.logs=g.logs.map(({choices,...a})=>({...a,mine:choices[i]}))
  }else if(g.id==='curl'){
    out.rounds=s==='result'?g.logs.length:ICE_ROUNDS;
    if(s==='iceIntro')return out;
    const {b,table,pos}=seat(g,i);
    out.table=table;out.color=b.stones[pos].t;
    out.settled=g.round+Number(s==='rest'||s==='result');
    out.centerRates=g.centerUnits.map(n=>n/ICE_UNIT/Math.max(1,out.settled));
    if(s==='aim'){out.board=Ice.privateView(b,pos);out.aim=g.aims[table][pos];out.locked=!!g.locks?.[i]}
    if(s==='sliding'){
      // 动画中只给自己这桌的轨迹，其他桌不能提前查看。
      const cur=g.logs[g.round];
      out.board={...cur.boards[table],me:pos};
      out.targets=cur.aims[table]
    }
    if(s==='rest'||s==='result'){
      const cur=g.logs[g.round];
      out.ranks=cur.ranks;out.gain=cur.gains?.[i]??cur.ranks.find(x=>x.t===out.color).avg;
      out.stone=cur.scores[table][pos];out.landing=cur.land?.[table]?.[pos];
      if(s==='result')out.roundHistory=g.logs
    }
  }else if(g.id==='chain'){
    if(s==='page'){
      const b=g.owners.findIndex(x=>x[g.round]===i);
      out.previous=g.round?sheet(g.books[b].at(-1)):null;
      if(out.previous)delete out.previous.p;
      out.draft=sheet(g.drafts[b])
    }else out.books=g.books.map(book=>book.map(sheet))
  }else if(g.id==='orange'){
    if(s==='edit')out.hand=g.hands[i].map(j=>handData(g.frames[j]));
    else out.movie=g.frames.map(f=>({...handData(f),who:f.who}))
  }else if(g.id==='estimate'){
    out.k=g.k;out.ascending=g.ascending;
    if(s==='flash'){
      out.open=!!g.opened[i];
      if(g.answers[i])out.mine={message:g.answers[i].message}
    }
    if(s==='answer'||s==='result'){
      out.logs=g.logs.map(({k,row})=>{
        const x=row[i];
        return {k,score:x.score,rank:x.rank,message:x.message}
      })
    }
  }else if(g.id==='draw'){
    out.artist=g.artist;if(s==='pick')out.end=g.pickAt;
    if(s==='pick'&&g.artist===i)out.words=g.words;
    if(s!=='pick'){
      out.lines=g.lines;
      if(s!=='paint'||g.artist===i||g.won[i])out.word=g.word;
      if(s==='paint'){
        // 仅供局内显示，结算时仍以本轮记录为准，避免重连重复加分。
        out.total=g.total.map((v,j)=>v+(j===g.artist?drawBonus(g):g.bonus[j]));
        out.hint=['随时可以猜',g.word.length+' 个字','开头是「'+g.word[0]+'」'][g.lastHint];
        out.clock=g.clock;out.threshold=g.threshold;out.first=g.first;
        out.gain=i===g.artist?drawBonus(g):g.bonus[i];
        out.guessed=g.arrivals.length;out.won=g.won[i];out.finishing=g.finishing
      }else{out.logs=g.logs;out.instant=g.instant;if(s==='answer')out.nextArtist=g.order[g.round+1]}
    }
  }
  return out
}
// 旧单轮版正在瞄准时沿用这一轮。旧版已经结算的回放保留为独立的一轮。
function restore(r){
  const g=r?.g;
  if(r.code!=='solo'&&!rules.ids.includes(r.selected))r.selected=rules.ids.includes(g?.id)?g.id:'emoji';
  if(g&&!rules.ids.includes(g.id)){r.g=null;go(r,'lobby',Date.now());return r}
  if(g?.id==='lunch'&&!g.values){r.g=null;go(r,'lobby',Date.now());return r}
  if(g?.id==='draw'&&r.stage==='paint'&&!g.clock){
    g.threshold=Math.ceil((r.people.length-1)/3);g.clock=120000;g.first=null
  }
  if(g?.id==='draw'&&r.stage==='paint'&&!g.arrivals){
    // 兼容旧版未完的轮次。保留首中记录，其他人按原时间分从高到低排序。
    g.arrivals=g.won.flatMap((v,i)=>v&&i!==g.artist?[i]:[])
      .sort((a,b)=>a===g.first?-1:b===g.first?1:g.bonus[b]-g.bonus[a]||a-b);
    g.arrivals.forEach((i,k)=>g.bonus[i]=PenSet.guessPoints(k+1));
    g.first=g.arrivals[0]??null
  }
  if(!r.end&&g?.id==='major'&&r.stage==='choose')r.end=Date.now()+15000;
  if(!r.end&&['draw','major'].includes(g?.id)&&r.stage==='answer')r.end=Date.now()+6000;
  if(g?.id==='estimate'&&!g.rankUnits&&r.stage!=='result'){
    // 旧局此前已结算的成绩原样保留，从下一次开题开始使用名次分。
    g.rankUnits=g.total.map(v=>Math.round(v*2*(r.people.length-1)));
    if(r.stage==='flash')g.answers=g.answers.map(a=>a?{...a,time:10000-a.time}:null)
  }
  if(g?.id==='curl'&&!g.units){
    g.units=r.people.map(()=>0);g.centerUnits=r.people.map(()=>0);
    if(r.stage==='result'&&g.out){
      const {ranks,leaders,scores}=g.out;
      g.logs=[{boards:g.match.boards.map(({known,me,...b})=>b),aims:g.aims,ranks,leaders,scores}];
      g.legacy=true;
      for(const b of g.match.boards)for(const s of b.stones){
        const line=ranks.find(o=>o.t===s.t);
        g.total[s.person]=line.avg;g.centerUnits[s.person]=(ICE_UNIT/line.n)*line.centers
      }
    }
  }
  return r
}
module.exports={create,join,action,tick,view,check,line,nickname,restore,award,showPoints};
