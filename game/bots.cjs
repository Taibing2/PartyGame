'use strict';
// 服务端本地陪玩。没有外部 API。不要在生成完之前把计划发给玩家。
const {rules:{pick,seq,shuffle,Ice,Glance,PenSet,Film,Relay}}=require('./shared.cjs');
function majority(n,options){
  const weights=seq(options,()=>.5+Math.random());
  return seq(n,()=>{
    let x=Math.random()*weights.reduce((a,b)=>a+b);
    return weights.findIndex((w,j)=>(x-=w)<0||j===weights.length-1)
  })
}
function guessPlan(people,artist){
  // 一小部分先认出轮廓，大多数等画出特征才猜，另一些会等到字数提示。
  return people.map((p,i)=>{
    if(!p.bot||i===artist||Math.random()>=.82)return null;
    const pace=Math.random();
    const [low,span]=pace<.18?[4700,4900]:pace<.73?[9800,10000]:[20200,16400];
    return {delay:Math.floor(low+Math.random()*span),effort:75+Math.random()*325}
  })
}
function inkLength(lines){
  let d=0;
  for(const line of lines)for(let i=1;i<line.p.length;i++){
    const [a,b]=line.p[i-1],[x,y]=line.p[i];d+=Math.hypot(x-a,y-b)
  }
  return d
}
function sketch(word,elapsed){
  // 用笔迹长度分配时间，每次换笔停一下。只有两个端点的长直线也会慢慢画出来。
  const gap=22,lines=word.lines;
  if(elapsed>=13500)return lines.map(({p,w,c})=>({p:p.slice(),w,c}));
  if(elapsed<=0)return [];
  let budget=(inkLength(lines)+Math.max(0,lines.length-1)*gap)*elapsed/13500;
  const shown=[];
  for(const {p,w,c} of lines){
    if(budget<0)break;
    const path=[p[0]];shown.push({p:path,w,c});
    for(let i=1;i<p.length;i++){
      const [x,y]=p[i-1],dx=p[i][0]-x,dy=p[i][1]-y,d=Math.hypot(dx,dy);
      if(budget<d){
        if(budget>0)path.push([Math.round(x+dx*budget/d),Math.round(y+dy*budget/d)]);
        return shown
      }
      budget-=d;path.push(p[i])
    }
    budget-=gap
  }
  return shown
}
function costume(cards){
  for(const f of cards){
    f.done=true;
    if(Math.random()<.10)Object.assign(f,Film.dress(f,[]))
  }
}
module.exports={majority,guessPlan,inkLength,sketch,costume,
  relay:Relay.bot,aim:Ice.shots,flash:Glance.peer};
