const Relay=(()=>{
 const {words}=PenSet;
 const names=['上面顶着','旁边藏着','追着','下面吊着','正飞向','踩着','躲在身后偷看','正在拍','撑伞去接','坐着','绑着气球追','举着旗子追'];
 const alias=words.flatMap(w=>w.aliases.map(t=>[t,w])).sort((a,b)=>b[0].length-a[0].length);
 function find(s){
   const result=[];
   for(let i=0;i<s.length;){
     const found=alias.find(([t])=>s.startsWith(t,i));
     if(!found){i++;continue}
     result.push(found[1]);i+=found[0].length
   }
   return result
 }
 // 只看手绘笔迹。把折线投到 24 × 24 格，在模板和手稿之间双向计算最近点距离。
 function shape(lines){
   let left=1e6,right=-1e6,top=1e6,base=-1e6;
   for(const l of lines)for(const [x,y] of l.p){left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);base=Math.max(y,base)}
   const z=21/Math.max(1,right-left,base-top),grid=new Set(),dist=new Uint8Array(576).fill(80);
   const mark=(x,y)=>grid.add(Math.round(11.5+x)*24+Math.round(11.5+y));
   for(const l of lines){
     let a,b;
     for(const [x,y] of l.p){
       const u=(x-(right+left)/2)*z,v=(y-(top+base)/2)*z;
       if(a!=null){
         const steps=Math.ceil(Math.max(Math.abs(a-u),Math.abs(b-v))*1.2);
         for(let i=1;i<steps;i++)mark(a+(u-a)*i/steps,b+(v-b)*i/steps)
       }
       mark(u,v);a=u;b=v
     }
   }
   grid.forEach(i=>dist[i]=0);
   for(let i=0;i<576;i++)dist[i]=Math.min(dist[i],i%24?1+dist[i-1]:80,i>=24?1+dist[i-24]:80);
   for(let i=575;i>=0;i--)dist[i]=Math.min(dist[i],i%24!==23?1+dist[i+1]:80,i<552?1+dist[i+24]:80);
   return {grid:[...grid],dist}
 }
 let templates;
 function silhouette(lines){
   if(!lines.length)return null;
   templates??=words.map(w=>shape(w.lines));
   const drawing=shape(lines),loss=(x,y)=>x.grid.reduce((s,i)=>s+y.dist[i],0)/x.grid.length;
   let value=Infinity,answer=null;
   templates.forEach((sample,i)=>{const k=loss(drawing,sample)+loss(sample,drawing);if(k<value){value=k;answer=words[i]}});
   return answer
 }
 const similar=['苹果 西瓜 小猪','香蕉 月亮 帆船','樱桃 眼镜 耳机','冰淇淋 雪糕 蘑菇','蛋糕 汉堡 三明治','雨伞 蘑菇 台灯','猫 小狗 兔子','铅笔盒 书包 书本','雪花 太阳 风扇','气球 棒棒糖 灯泡 热气球','篮球 足球 闹钟 甜甜圈','电视 电脑 冰箱 邮筒','乌龟 蜗牛 螃蟹','鱼 章鱼 蝴蝶','自行车 汽车 眼镜','火箭 飞机 风筝','铅笔 牙刷 钥匙','雪人 小猪 荷包蛋','云 树 仙人掌','雨靴 书包 相机','剪刀 眼镜 蝴蝶'].map(x=>x.split(' '));
 const mistaken=w=>pick(similar.find(row=>row.includes(w.name))?.filter(name=>name!==w.name)||[w.name]);
 function doodle(sentence,round,seed=Math.floor(Math.random()*4294967296)){
   // 机器画稿从种子复现。书册只存种子和短句，避免数百幅画耗尽本地存储。
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const pick=a=>a[Math.floor(rand()*a.length)];
   const found=find(sentence),k=names.reduce((best,t,i)=>sentence.includes(t)&&t.length>(names[best]?.length||0)?i:best,-1);
   const [a,b]=found.length?found:[pick(words)];let lines=[];
   function append(x,cx,cy,z){
     const wobble=rand()*.35-.175,C=Math.cos(wobble)*z,S=Math.sin(wobble)*z;
     x.lines.forEach(l=>lines.push({c:pick(['#154039','#173132','#16556a']),w:l.w*.87,p:l.p.map(([x,y])=>[cx+C*(x-300)-S*(y-210),cy+S*(x-300)+C*(y-210)])}))
   }
   if(!b)append(a,300,210,.88);
   else if(k===0||k===3||k===5||k===9){
    const upper=k===0?b:a,lower=k===0?a:b;
    append(upper,300,115,.52);append(lower,300,302,.52);
    if(k===3)lines.push({p:[[300,166],[300,241]],w:4,c:'#c1562f'});
    if(k===5||k===9)for(const x of [264,336])lines.push({p:[[x,181],[x,224],[x+24,224]],w:7,c:'#19443d'})
   }else if(k===6){append(a,219,138,.50);append(b,354,246,.78)}
   else if(k===7){append(a,166,161,.60);append(b,423,287,.49);lines.push({p:[[222,190],[352,172],[435,185]],w:8,c:'#c1562f'},{p:[[363,374],[475,374]],w:5,c:'#19443d'})}
   else{
    const extra=[8,10,11].includes(k);
    append(a,151,extra?272:206,extra?.55:.65);append(b,452,210,.62);
    if(extra&&k!==11)append(words.find(w=>w.name===(k===8?'雨伞':k===10?'气球':'风筝')),146,98,.42);
    if(k===11)lines.push({p:[[107,158],[107,27],[195,64],[107,83]],w:7,c:'#c1562f'});
    if(k>=2)lines.push({p:[[260,214],[341,214],[322,197],[341,214],[322,233]],w:6,c:'#c1562f'})
   }
   return lines
 }
 // 按主角分别保存用过的搭配。只保存系统产生的组合编号，不存自填内容。
 function idea(avoid=[],custom=''){
   const a=Deck.take('lead',words,{id:w=>w.name,avoid});
   avoid.push(a.name);
   const other=words.filter(w=>w!==a);
   const phrase=i=>a.name+names[i%names.length]+other[Math.floor(i/names.length)].name;
   const ids=seq(other.length*names.length);
   return phrase(Deck.take('phrase2.'+a.name,ids,{avoid:custom?ids.filter(i=>phrase(i)===custom):[]}))
 }
 function make(n,L,seed){
  const order=shuffle(seq(n)),avoid=words.filter(w=>seed.startsWith(w.name)).map(w=>w.name);
  const owners=seq(n,i=>seq(L,j=>order[(order.indexOf(i)+j)%n]));
  const books=seq(n,i=>[!i&&!seed?{p:i,empty:true}:{p:i,txt:i===0?seed:idea(avoid,seed)}]);
  return {owners,books}
 }
 function linesOf(o){return o.empty?[]:o.lines||doodle(o.source,0,o.sketch)}
 function bot(p,book){
   const prev=book.at(-1);
   // 收到白页就另起一个点子，绝不回看白页之前的线索。
   if(book.length%2===1)return {p,source:prev.empty?idea():prev.txt,sketch:Math.floor(Math.random()*4294967296)};
   if(prev.empty)return {p,txt:idea()};
   if(prev.lines){
     const guess=silhouette(prev.lines);
     return {p,txt:guess?guess.name:idea()}
   }
   const message=prev.source||'',found=find(message),a=found[0]||pick(words),b=found[1];
   if(!b)return {p,txt:pick([a.name,mistaken(a)])};
   const act=names.filter(t=>message.includes(t)).sort((a,b)=>b.length-a.length)[0]||'旁边藏着';
   return {p,txt:pick([mistaken(a)+act+b.name,a.name+act+mistaken(b),b.name+'追着'+a.name,a.name+pick(names)+b.name])}
 }
 return {make,bot,names,find,silhouette,doodle,idea,linesOf}
})();
