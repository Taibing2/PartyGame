'use strict';
const {rules:{shuffle,Deck}}=require('./shared.cjs');
const {groups,normalize}=require('./riddles.cjs');
const GUESS_MS=18000,PLUS_MS=4000,SHOW_MS=4600,ROUNDS=18;
function start(r,t,go){
 const g=r.g;
 g.order=[];
 const sections=groups.map(list=>shuffle(list.map((_,i)=>i)));
 for(let pass=0;pass<ROUNDS/3;pass++){
   const order=shuffle([0,1,2]);
   if(order[0]===g.order.at(-1)?.[0])order.push(order.shift());
   for(const topic of order)g.order.push([topic,sections[topic][pass]])
 }
 go(r,'emojiReady',t,4000)
}
function next(r,t,go){
 const g=r.g,[topic,section]=g.order[g.round];
 // 只在真正出题时取用，提前结束不消耗后面的题。
 g.puzzle=Deck.take('emoji.'+topic+'.'+section,groups[topic][section],{id:p=>p.answer});
 g.first=null;g.bonus=r.people.map(()=>0);g.lastTry=r.people.map(()=>0);g.clue=0;
 // 先留出给真人读题和输入中文的时间。脚本人数越多，单个脚本的答对概率越低。
 const count=r.people.filter(p=>p.bot).length;
 const earliest=9200+section*320+Math.random()*3700;
 g.bots=r.people.flatMap((p,i)=>p.bot&&Math.random()<Math.min(.66,5/Math.max(1,count))?
   [{i,at:t+Math.round(earliest+Math.random()*6900)}]:[]).sort((a,b)=>a.at-b.at);
 go(r,'emoji',t,GUESS_MS)
}
function correct(r,i,t){
 const g=r.g;
 if(g.bonus[i]||t>=r.end)return;
 if(g.first===null){
   g.first=i;
   r.end=Math.min(r.end,t+PLUS_MS);
   g.bonus[i]=3
 }else g.bonus[i]=g.bonus.filter(Boolean).length===1?2:1
}
// 由同一个时钟处理提交、脚本与揭晓。首答只改变截止时刻，保留其他人正在输入的文字。
function tick(r,t,go){
 const g=r.g;
 if(r.stage==='emojiReady'||r.stage==='emojiShow'){
   if(t<r.end)return false;
   if(r.stage==='emojiShow')g.round++;
   next(r,t,go);return true
 }
 if(r.stage!=='emoji')return false;
 let changed=false;
 while(g.bots.length&&g.bots[0].at<=t&&g.bots[0].at<r.end){
   const b=g.bots.shift();correct(r,b.i,b.at);changed=true
 }
 if(t>=r.end){
   const {icons,layout,answer}=g.puzzle;
   g.total=g.total.map((n,i)=>n+g.bonus[i]);
   g.logs.push({icons,layout,answer,first:g.first,bonus:g.bonus});
   const final=g.round+1>=g.order.length;
   go(r,final?'result':'emojiShow',t,final?0:SHOW_MS);return true
 }
 const clue=g.first!==null?Math.max(1,g.clue):r.end-t<=4000?2:r.end-t<=10000?1:0;
 if(g.clue!==clue){g.clue=clue;changed=true}
 return changed
}
function action(r,i,a,t){
 const g=r.g;
 if(a.type!=='guess'||r.stage!=='emoji'||t>=r.end||t<r.since)throw new RangeError('这一题已结束');
 if(g.bonus[i])throw new RangeError('这题已经答对了');
 if(typeof a.value!=='string'||a.value.length>48)throw new RangeError('请只填写一个词');
 const word=normalize(a.value);
 if(!word)throw new RangeError('先写个答案吧');
 if(g.lastTry[i]&&t-g.lastTry[i]<450)return {quiet:true,retry:true,miss:true};
 g.lastTry[i]=t;
 if(!g.puzzle.keys.includes(word))return {quiet:true,miss:true};
 correct(r,i,t);
 return {hit:g.bonus[i]}
}
function view(r,i,out){
 const g=r.g;
 out.rounds=g.order.length;
 if(r.stage==='emoji'){
   const {category,icons,layout,answer,hint}=g.puzzle;
   out.puzzle={icons,layout:layout||'plain'};
   if(g.clue||g.first!==null)Object.assign(out.puzzle,{category,len:[...answer].length,hint,initial:g.clue>=2?[...answer][0]:''});
   out.total=g.total.map((v,j)=>v+g.bonus[j]);
   out.windowMs=GUESS_MS;out.first=g.first;out.gain=g.bonus[i];out.solved=g.bonus.filter(Boolean).length
 }else if(['emojiShow','result'].includes(r.stage)){
   const logs=r.stage==='result'?g.logs:g.logs.slice(-1);
   out.logs=logs.map(({icons,layout,answer,first,bonus})=>({icons,layout,answer,first,second:bonus.indexOf(2),gain:bonus[i],solved:bonus.filter(Boolean).length}))
 }
}
module.exports={start,tick,action,view};
