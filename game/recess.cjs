'use strict';
const {rules:{Deck,seq,shuffle,pick,tally}}=require('./shared.cjs');
const active=id=>id==='lunch';
const menus=[
 ['糖醋里脊','照烧鸡腿','番茄鸡蛋面','土豆炖牛腩','小炒肉'],['锅包肉','红烧排骨','鱼香肉丝','香辣虾','麻婆豆腐'],
 ['牛肉饼','炸鸡柳','热干面','葱油饼','馄饨'],['烤冷面','手抓饼','鸡蛋灌饼','炸串','煎饼果子'],
 ['红烧狮子头','酸菜鱼','干锅花菜','粉蒸肉','小酥肉'],['鲜肉小笼','豆腐脑','葱油拌面','油条','生煎包'],
 ['咖喱牛腩','宫保鸡丁','土豆丝卷饼','家常豆腐','地三鲜'],['铁板鱿鱼','炸酱面','炒河粉','拉面','烤肉拌饭'],
 ['烧鸭饭','黑椒牛柳','鸡排饭','卤肉饭','叉烧饭'],['香酥鸡翅','糖醋小排','什锦炒饭','回锅肉','辣子鸡'],
 ['栗子烧鸡','梅菜扣肉','鱼丸米线','松鼠鱼','四喜丸子'],['鸡肉卷','肉夹馍','牛肉粉','凉皮','油泼面']
];
// 每个窗口保底一份。其余按权重随机分配，单项有上限。高分档的实际份数不固定。
function portions(n,values){
 const weights=[2.45,1.76,1.29,.91,.59],stock=values.map(()=>1);
 for(let extra=n+Math.round(n/10)-5;extra>0;extra--){
   const w=values.map((v,i)=>stock[i]>=Math.ceil(n*.42)?0:weights[v-2]);
   let x=Math.random()*w.reduce((a,b)=>a+b);
   stock[w.findIndex((z,j)=>(x-=z)<0||j===4)]++
 }
 return stock
}
function start(r,t,go){
 const g=r.g;
 g.traits=r.people.map(()=>pick(['wait','move','risk','move','steady']));
 lunch(r,t,go)
}
function lunch(r,t,go){
 const g=r.g;
 g.menuId=Deck.take('meals',seq(menus.length),{avoid:g.logs.map(x=>x.menuId)});
 g.menu=shuffle(menus[g.menuId].slice());
 g.values=shuffle([2,3,4,5,6]);
 g.stock=portions(r.people.length,g.values);
 const ids=seq(5),popular=pick(ids);
 g.choice=r.people.map((p,i)=>{
   if(!p.bot)return -1;
   const value=g.traits[i]==='risk'?5:g.traits[i]==='steady'?2:3;
   return Math.random()<.12?popular:Math.random()<.55?pick(ids):pick(ids.filter(j=>Math.abs(g.values[j]-value)<=1))
 });
 go(r,'lineup',t,8000)
}
function shift(r,t,go){
 const g=r.g;
 g.first=g.choice.slice();g.before=tally(5,g.first);
 const open=g.stock.map((n,i)=>n-g.before[i]);
 g.choice=g.first.map((x,i)=>{
   const style=g.traits[i];
   if(!r.people[i].bot||style==='wait')return x;
   const available=seq(5).filter(j=>j!==x&&open[j]>0);
   if(!available.length)return x;
   if(style==='risk')return open[x]<0&&Math.random()<.54?pick(available):x;
   const ranked=available.map(j=>[j,open[j]*.65+(g.values[j]+(open[j]===1?1:0))*(style==='steady'?.17:.46)+Math.random()*3]);
   const to=ranked.sort((a,b)=>b[1]-a[1])[0][0];
   return Math.random()<(open[x]<0?.74:open[x]===0?.16:.11)?to:x
 });
 go(r,'requeue',t,8000)
}
function serve(r,t,go){
 const g=r.g,after=tally(5,g.choice),safe=after.map((n,j)=>n<=g.stock[j]);
 const all=safe.every(Boolean)&&!g.choice.includes(-1),moves=seq(5,()=>Array(5).fill(0));
 const payouts=after.map((n,j)=>!n||!safe[j]?0:g.values[j]+Number(n===g.stock[j]));
 const bonus=g.choice.map((x,i)=>{
   const from=g.first[i];
   if(from>=0&&x>=0)moves[from][x]++;
   const gain=payouts[x]||0;
   g.total[i]+=gain;return gain
 });
 g.logs.push({menuId:g.menuId,menu:g.menu,values:g.values,stock:g.stock.slice(),before:g.before,after,moves,all,bonus,payouts,choice:g.choice.slice(),
   fed:bonus.filter(x=>x>0).length,first:g.first.slice()});
 go(r,g.round===2?'result':'served',t,g.round===2?0:5500)
}
function resolve(r,t,go){
 switch(r.stage){
   case 'lineup':return shift(r,t,go);
   case 'requeue':return serve(r,t,go);
   case 'served':r.g.round++;return lunch(r,t,go);
   default:throw new RangeError('已经结束')
 }
}
function action(r,i,a,t){
 const v=a.value;
 if(a.type!=='choose'||!Number.isInteger(v)||v<0||v>=5||!['lineup','requeue'].includes(r.stage)||t>=r.end||t<r.since)throw new RangeError('这一轮不能再选了');
 if(a.rev!=null){
   if(!Number.isSafeInteger(a.rev)||a.rev<=r.revisions[i])throw new RangeError('选择已更新');
   r.revisions[i]=a.rev
 }
 r.g.choice[i]=v;
 return {quiet:true,choice:v}
}
function view(r,i,out){
 const g=r.g,s=r.stage;
 out.choice=g.choice[i];out.menu=g.menu;out.values=g.values;
 if(s!=='lineup')out.stock=g.stock;
 if(s==='requeue'){out.before=g.before;out.first=g.first[i]}
 if(s==='served'||s==='result')out.logs=g.logs.map(({choice,bonus,first,...x})=>({...x,mine:choice[i],first:first[i],gain:bonus[i]}))
}
module.exports={active,start,resolve,action,view,portions};
