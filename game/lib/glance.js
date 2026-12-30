const Glance=(()=>{
 const names=['还剩几成','候鸟点名','找反方向','灯亮过哪里','停在桥上','哪边鱼多','按序点泡泡','接住落叶','快递取件码','谁换了座','绿灯起跑','心里数三秒','彩笔捣乱','方向接力','星星在哪杯','末班车','翻牌配对','两数凑十','跟着敲','量布条'];
 const p={cup:1200,birds:[13,17],flock:2480,duck:6,search:3250,grid:6,lights:[8,9,10],show:2700,bridge:252,speed:385,fish:[8,11],delta:1,pond:1720,cols:5,balls:25,bubble:16500,drops:6,fall:680,code:400,blank:1000};
 const rules=[
   '记住杯里还剩百分之几。杯子消失后，拖滑块回答。','数小鸟。画面消失后，用数字键输入总数。',
   '点唯一朝左的小鸭。先比谁点错得少，再比谁更快。','记住亮起的 8 到 10 格。灯灭后，把它们点回来。',
   '把白点停在桥上。越靠近两端档位越高，桥外零分。','连看三次鱼塘。每次鱼消失后，选鱼多的一边。',
   '按屏幕指定的顺序点完 25 个泡泡。每次点错扣半秒。','先点左、中、右选位置，再换道接六片落叶。',
   '六位取件码只闪 0.4 秒。记住它，再从四个号码中选出来。','记住九个图案。空白一秒后，点出互换的两格。',
   '看到绿色的「跑」再点。红灯抢跑就没分。','看到「开始」就默数三秒，觉得到了就按停。',
   '只看墨水。比如用蓝笔写「红」，就点「蓝」。连答四次。','从左往右看上面的箭头。下方点相同方向，一次点一个。',
   '盯住带星星的杯子。等五只杯子停稳，点星星藏的那只。','记住最初人数。七站里，加号上车，减号下车。最后拖滑块报人数。',
   '25 张牌里只有 4 对。先记位置，再翻出相同的两张。','只看数字，别管颜色。找两张加起来等于 10 的牌，连找三次。',
   '四个鼓会依次亮起五次。照原来的顺序敲一遍。','八根布条方向不同，直接点最长的那根。'
 ];
 const grade=v=>clamp(Math.round(v),0,100);
 function estimate(juice,d){return grade(100-(juice?Math.max(0,Math.abs(d)-3)*4:Math.abs(d)*14))}
 const bands=[100,70,45,20,45,70,100];
 function bridgeScore(p,d){
   if(Math.abs(d)>p.bridge/2)return 0;
   const halfBand=p.bridge/14;
   return bands[3+Math.min(3,Math.floor((Math.abs(d)+halfBand)/(2*halfBand)))]
 }
 const busScore=d=>grade(100-14*Math.abs(d));
 function busRoute(){
   const initial=pick([6,7,8,9,10,11,12]),changes=[];let total=initial;
   for(let i=0;i<7;i++){
     const choices=[-5,-4,-3,-2,-1,1,2,3,4,5].filter(v=>total+v>=1&&total+v<=28&&v!==changes.at(-1)&&v!==-changes.at(-1)&&!(v*changes.at(-1)>0&&v*changes.at(-2)>0));
     const v=pick(choices);changes.push(v);total+=v
   }
   return {initial,changes,total}
 }
 // 七次错身，每次两对同时动，不连续重复同一套交换。
 // 先独立抽星杯起点和终点，再从二者间的可行路线里抽，避免只看起点就能猜终点。
 let routes;
 function cupRoute(){
   if(!routes){
     routes=seq(5,()=>seq(5,()=>[]));
     const patterns=[[0,2],[0,3],[1,3]];
     function collect(frames,last){
       const prev=frames.at(-1);
       if(frames.length===8){prev.forEach((id,pos)=>routes[id][pos].push(frames));return}
       for(const pair of patterns){
         if(last===pair)continue;
         const next=prev.slice();
         for(const k of pair)[next[k],next[k+1]]=[next[k+1],next[k]];
         collect([...frames,next],pair)
       }
     }
     collect([seq(5)],null)
   }
   const star=pick(seq(5)),answer=pick(seq(5));
   return {star,answer,frames:pick(routes[star][answer]).map(f=>f.slice())}
 }
 function codeSet(){
   const digits=shuffle(seq(10)).slice(0,6);
   // 任一位上的两个数字各出现两次，不能根据选项中出现最多的数拼答案。
   const list=[0,3,5,6].map(mask=>digits.map((_,i)=>digits[i^((mask>>(i>>1))&1)]).join(''));
   return {code:pick(list),choices:shuffle(list)}
 }
 const inks=['#cf272a','#e6690a','#e8b600','#088747','#1b5bcc','#7935aa','#eb599a','#101719','#868c90'];
 const inkNames=Array.from('红橙黄绿蓝紫粉黑灰');
 const directions=['↖','↑','↗','←','→','↙','↓','↘'];
 function path8(){
   const path=shuffle([...shuffle([0,2,5,7]).slice(0,3),...shuffle([1,3,4,6]).slice(0,3),pick(seq(8)),pick(seq(8))]);
   return path
 }
 function pairs25(){
   const single=shuffle(seq(21));return shuffle([...single,...single.slice(0,4)])
 }
 function fabrics(){
   const lengths=shuffle([102,94,88,83,79,73,67,60]),rotation=shuffle([0,90,45,-45,25,-25,65,-65]);
   return lengths.map((size,i)=>({size,angle:rotation[i]+pick([-4,-2,0,2,4])}))
 }
 function bridgeX(p,ms){return 42+516-Math.abs(516-(p.speed*ms/1000)%1032)}
 function leaves(p){
   const lanes=[];
   for(let i=0;i<p.drops;i++){
     const skip=i>1&&lanes[i-2]===lanes[i-1];
     lanes.push(pick([0,1,2].filter(j=>!skip||j!==lanes[i-1])))
   }
   return lanes
 }
 function bird(g,x,y,r,sign=1,swim=false){
   g.save();g.translate(x,y);g.scale(sign*r/20,r/20);
   const I='#1f4440';
   if(swim){
    g.fillStyle='#f37b4b';g.beginPath();g.moveTo(-8,0);g.lineTo(-20,-9);g.lineTo(-20,10);g.closePath();g.fill();
    g.beginPath();g.ellipse(1,0,15,10,0,0,Math.PI*2);g.fillStyle='#f98c55';g.fill();g.strokeStyle=I;g.lineWidth=1.6;g.stroke()
   }else{
    circle(g,-3,3,13,'#ffbd35',I,2);circle(g,6,-6,10,'#ffe068',I,2);
    rect(g,14,-6,9,5,2,'#bf4d20');circle(g,-7,4,6,'#e58524');
   }
   circle(g,9,swim?-2:-8,2.3,I);g.restore()
 }
 function scatter(n,cols,rows,W=600,H=400,x=0){
   const w=W/cols,h=H/rows;
   return shuffle(seq(cols*rows)).slice(0,n).map(i=>[x+(i%cols+.39+.22*Math.random())*w,(Math.floor(i/cols)+.37+.26*Math.random())*h,Math.min(w,h)*.355])
 }
 const sets=[[0,1,5,19,9],[2,6,13,17,12],[3,8,16,18,15],[4,7,10,11,14]];
 function mixed(history=[]){
   const seen=Array.isArray(history)?history.slice(-15):[],partial=pick(seq(4));
   const bags=sets.map((a,i)=>shuffle(shuffle(a).sort((x,y)=>seen.lastIndexOf(x)-seen.lastIndexOf(y)).slice(0,i===partial?3:4)));
   const deck=[];
   while(deck.length<15){
     const batch=shuffle(bags.filter(b=>b.length)).map(b=>b.pop());
     if(batch.length>1&&sets.some(s=>s.includes(deck.at(-1)??seen.at(-1))&&s.includes(batch[0])))batch.push(batch.shift());
     deck.push(...batch)
   }
   return deck
 }
 // 误差关用真实偏差，计时关只在表现相同时比较操作用时（毫秒）。
 const timed=k=>![4,7,11].includes(k);
 const precision=k=>[0,1,11,15].includes(k);
 const compare=(a,b)=>b.score-a.score||(a.time||0)-(b.time||0);
 const value=(units,n)=>Math.round(100*units/(2*(n-1)))/100;
 function standings(k,answers){
   const n=answers.length,order=[];
   const rows=answers.map((a,i)=>{
     const error=a?.detail?.error,exact=precision(k)&&Number.isFinite(error);
     const valid=exact||a?.score>0;
     const time=valid&&timed(k)?a.time||0:0;
     if(valid)order.push({i,score:exact?-Math.abs(error):a.score,time});
     return {score:0,rank:0,units:0,time,raw:a?.score||0,...(exact?{error}:{}),message:a?.message||(!a?'这关没有交卷':'')}
   });
   order.sort(compare);
   // 有效名次用全场人数等距定价，零分不瓜分名次分。以整数分子累计，整局只舍入一次。
   for(let j=0;j<order.length;){
     let last=j;
     while(last+1<order.length&&compare(order[j],order[last+1])===0)last++;
     const units=200*(n-1)-90*(j+last);
     for(let x=j;x<=last;x++)Object.assign(rows[order[x].i],{rank:j+1,units,score:value(units,n)});
     j=last+1
   }
   return rows
 }
 function peer(k,detail={}){
   const noise=()=>Math.abs(Math.random()+Math.random()-1);
   // 模拟同学用同一套计分。假设值只影响陪玩成绩。
   const count=[0,0,0,detail.lights||9,0,3,0,6,0,2,0,0,4,8,0,0,4,3,5,0][k];
   const chance=[0,0,0,.65,0,.70,0,.72,.61,.66,.78,0,.71,.76,.63,0,.65,.75,.74,.67][k];
   const hits=seq(count,()=>Math.random()<chance).filter(Boolean).length;
   let score=count?grade(100*hits/count):Math.random()<chance?100:0;
   const facts={};
   if(k<=1)score=estimate(!k,facts.error=Math.round(noise()*(k?6:26)));
   if(k===2)score=pick([0,40,70,85,85,100,100,100,100]);
   if(k===4)score=bridgeScore(p,p.bridge*(.4+(Math.random()+Math.random()-1)*.28));
   if(k===6){
     const perTap=500+noise()*1350,errors=pick([0,0,0,1,1,2]);
     const available=p.bubble-500*errors;
     const hit=Math.min(p.balls,Math.floor(available/perTap));
     return {score:grade(100*hit/p.balls),time:hit===p.balls?Math.round(hit*perTap+errors*500):p.bubble}
   }
   if(k===11)score=watchScore(facts.error=Math.round(noise()*1020));
   if(k===15)score=busScore(facts.error=Math.round(noise()*7));
   // 每种题按实际操作窗口模拟，未完成的配对在到时统一交卷。
   const windowMs=[5000,5000,p.search,8000,0,2350,0,0,3600,3800,1250,0,2250,5600,2600,5000,12500,2850,4050,4400][k];
   const spent=k===16&&score<100?windowMs:Math.round((.26+.64*Math.random())*windowMs);
   return {score,time:timed(k)&&(score||precision(k))?spent:0,detail:facts}
 }
 function watchScore(delta){return grade(100-Math.max(0,Math.abs(delta)-100)/8)}
 return {mixed,peer,names,rules,bird,scatter,p,grade,estimate,bridgeScore,bridgeX,leaves,compare,standings,value,timed,watchScore,bands,busScore,busRoute,cupRoute,codeSet,inks,inkNames,directions,path8,pairs25,fabrics}
})();
