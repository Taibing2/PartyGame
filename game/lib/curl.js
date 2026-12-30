const Ice=(()=>{
const teams=['朱红','湖蓝','松绿','葡萄'],marks=['●','▲','■','◆'],colors=['#cf4027','#205daa','#00765a','#814297'];
const maps=[
 ['放学抢座',0,[[152,200],[320,174],[488,200],[152,400],[320,426],[488,400]]],
 ['错车道',1,[[181,155],[318,218],[459,155],[181,418],[318,488],[459,418]]],
 ['十字路口',2,[[320,300],[320,139],[476,251],[414,432],[226,432],[164,251]]],
 ['两头甜',0,[[135,243],[252,316],[141,407],[499,193],[388,284],[505,357]]],
 ['回形跑道',2,[[180,230],[320,160],[460,230],[460,370],[320,440],[180,370]]],
 ['斜着放学',1,[[190,165],[340,182],[453,269],[186,303],[300,393],[443,452]]]
];
const countFor=n=>n<=12?2:n<=20?3:4;
const tableCount=n=>Math.max(2,Math.ceil(n/8));
 // 人数先按无序整数分拆等概率抽取，拿到人数后才随机配色、打乱座位。
 const partitions=new Map();
 function rosters(n,k=countFor(n)){
   const key=n+'-'+k;
   if(!partitions.has(key)){
     const out=[];
     function walk(rest,min,head){
       const slots=k-head.length;
       if(slots===1){if(rest>=min)out.push(Object.freeze([...head,rest]));return}
       for(let i=min;i*slots<=rest;i++)walk(rest-i,i,[...head,i])
     }
     walk(n,1,[]);partitions.set(key,Object.freeze(out))
   }
   return partitions.get(key)
 }
 function teamSizes(n,rand=Math.random){
   const pool=rosters(n);
   return pool[Math.floor(rand()*pool.length)]
 }
function setup(n,k){
 const count=countFor(n),tables=tableCount(n),size=Math.ceil(n/tables);
 const r=29,R=r*1.19,mirror=pick([0,1,2,3]);
 const [name,type,all]=maps[k],flip=([x,y])=>[mirror&1?640-x:x,mirror&2?600-y:y];
 const goals=all.map(flip),prizes=shuffle([2,4,4,6,6,8]);
 const people=shuffle(seq(n)),sizes=shuffle(teamSizes(n)),colorsBySeat=shuffle(sizes.flatMap((len,t)=>Array(len).fill(t)));
 const capacities=shuffle(seq(tables,id=>Math.floor(n/tables)+(id<n%tables?1:0)));
 const boards=seq(tables,id=>{
   const seats=capacities[id],deck=colorsBySeat.splice(0,seats);
   const stones=seq(seats,i=>{
     const person=people.pop(),t=deck[i];
     if(type===2){const theta=2*Math.PI*i/seats+.08;return {person,t,p:flip([320+266*Math.cos(theta),300+252*Math.sin(theta)])}}
     const side=i%2,width=side?Math.floor(seats/2):Math.ceil(seats/2),f=Math.floor(i/2)/(width-1);
     return {person,t,p:flip(type?[side?588:52,78+444*f]:[76+488*f,side?548:52])}
   });
   const known=stones.map((_,i)=>shuffle(seq(seats).filter(j=>i!==j)).slice(0,Math.ceil((seats-1)/3)));
   return {r,R,k,name,id,me:stones.findIndex(s=>!s.person),known,n:seats,prizes:prizes.slice(),goals:goals.map(p=>p.slice()),stones}
 });
 return {k,n,name,count,tables,boards,my:boards.findIndex(b=>b.me>=0)}
}
// 联机时，瞄准阶段只需给每个座位下发这一份视图。
function privateView(board,i){
 if(!Number.isInteger(i)||!board.stones[i])throw new RangeError('座位无效');
 const {name,id,goals,r,R,n,known}=board;
 return {name,id,goals,prizes:board.prizes,r,R,n,me:i,stones:board.stones.map((s,j)=>({p:s.p,t:j===i||known[i].includes(j)?s.t:null}))}
}
function shots(a){
 const hot=a.prizes?a.goals[a.prizes.indexOf(Math.max(...a.prizes))]:pick(a.goals);
 return a.stones.map(()=>(Math.random()<.27?hot:pick(a.goals)).map(v=>v+(Math.random()+Math.random()-1)*a.r*1.42))
}
function landing(a,x,y){
 let best={points:0,center:false,ring:-1};
 a.goals.forEach(([u,v],j)=>{
   const d=Math.hypot(x-u,y-v),max=a.prizes?.[j]??2,center=d<=a.R;
   const points=center?max:d<=a.R+a.r?max/2:0;
   if(points>best.points||points===best.points&&center&&!best.center)best={points,center,ring:j}
 });
 return best
}
function value(a,x,y){return landing(a,x,y).points}
function run(a,targets,save=true){
 const {n,r}=a,dt=.01,mu=382;
 const blocks=a.stones.map(({p:[x,y],t},i)=>{
  const dx=targets[i][0]-x,dy=targets[i][1]-y,d=Math.hypot(dx,dy);
  const scale=d?Math.sqrt(2*mu*d)/d:0;
  return {x,y,vx:dx*scale,vy:dy*scale,t}
 });
 const frames=[],hits=[],recent=new Map(),d2=4*r*r;
 const snap=()=>{if(save)frames.push(blocks.map(b=>[b.x,b.y]))};
 snap();
 for(let f=1;f<=320;f++){
  let live=false;
  for(const o of blocks){
   const s=Math.hypot(o.vx,o.vy);
   if(!s)continue;live=true;
   const u=Math.min(dt,s/mu),w=1-mu*u/s;
   o.x+=o.vx*u*(1+w)/2;o.y+=o.vy*u*(1+w)/2;
   o.vx*=Math.max(0,w);o.vy*=Math.max(0,w);
   if(s<=mu*dt+.001)o.vx=o.vy=0;
  }
  for(let pass=0;pass<3;pass++)for(let i=0;i<n;i++){
   const b=blocks[i];
   for(let j=0;j<i;j++){
    const c=blocks[j],dx=b.x-c.x,dy=b.y-c.y,dd=dx*dx+dy*dy;
    if(dd>=d2)continue;
    const d=Math.sqrt(dd),X=d?dx/d:1,Y=d?dy/d:0,sep=(2*r-d+.001)/2;
    b.x+=X*sep;b.y+=Y*sep;c.x-=X*sep;c.y-=Y*sep;
    const v=(c.vx-b.vx)*X+(c.vy-b.vy)*Y;
    if(v<=0)continue;
    b.vx+=X*v*.93;b.vy+=Y*v*.93;c.vx-=X*v*.93;c.vy-=Y*v*.93;
    if(v>23&&f-(recent.get(i*n+j)??-100)>10){
      recent.set(i*n+j,f);hits.push({i,j,f,same:b.t===c.t,power:Math.min(1,v/610),x:(b.x+c.x)/2,y:(b.y+c.y)/2,nx:X,ny:Y})
    }
   }
   if(b.x<r||b.x>640-r){b.vx=(b.x<r?1:-1)*Math.abs(b.vx)*.76;b.x=clamp(b.x,r,640-r)}
   if(b.y<r||b.y>600-r){b.vy=(b.y<r?1:-1)*Math.abs(b.vy)*.76;b.y=clamp(b.y,r,600-r)}
  }
  snap();if(!live)break
 }
 const land=blocks.map(b=>landing(a,b.x,b.y)),scores=land.map(o=>o.points);
 const raw=sum(scores);
 return {frames,blocks,scores,land,hits,raw,n,id:a.id,avg:raw/n}
}
function compare(x,y){return y.raw*x.n-x.raw*y.n||y.centers*x.n-x.centers*y.n}
function standings(match,runs){
 const scores=seq(match.count,t=>({t,n:0,raw:0,centers:0}));
 match.boards.forEach((b,j)=>b.stones.forEach((s,i)=>{
   const line=scores[s.t],points=runs[j].scores[i];
   line.n++;line.raw+=points;line.centers+=Number(runs[j].land[i].center)
 }));
 for(const l of scores){l.avg=l.raw/l.n;l.rate=l.centers/l.n}
 const ranks=scores.slice().sort((a,b)=>compare(a,b)||a.t-b.t);
 return {scores,ranks,leaders:ranks.filter(r=>compare(r,ranks[0])===0).map(r=>r.t)}
}
function play(match,targets,save=true){
 const runs=match.boards.map((b,t)=>run(b,targets[t],save));
 return {runs,...standings(match,runs)}
}
function defaultAim(b){return pick(b.goals)}
function retry(match,targets,spot){
 const a=match.boards[match.my];
 return run(a,targets[match.my].map((v,i)=>i===a.me?spot:v),true)
}
return {rosters,teamSizes,maps,teams,marks,colors,setup,shots,value,landing,run,play,countFor,tableCount,compare,retry,defaultAim,privateView,standings}
})();
