const Film=(()=>{
 const actors=['橘子','青苹果','番茄','西瓜','足球','小鸡','饭团','小猫','甜甜圈','云朵','柠檬','土豆','小兔','小熊','熊猫','海豹','小猪','小幽灵','土星','布丁','草莓','吐司','星星','章鱼'];
 const colors=['#ff8533','#96c845','#f25d4e','#66bf7d','#fbfbf7','#ffcf43','#fffef6','#ffb463','#ed99aa','#fff','#ffde45','#e7ae66'];
 const mood=['微笑','眨眼','惊讶','困了','生气','笑弯了','流泪','心动','发呆','星星眼','吐舌','晕乎乎'],prop=['空手','王冠','眼镜','围巾','蝴蝶结','小旗','小花','耳机','礼帽','雨伞','领结','小翅膀','气球','画家帽','魔法棒','书包'];
 const paths=['连续弹跳','转一圈回来','乘风起伏','滑板急停'];
 function draft(i,N,key){
  const t=i/(N-1),pi=Math.PI,turn=t*2*pi,u=t*3%1;
  const [x,y,r]=[
   [69+462*t,326-218*4*u*(1-u),t*720],
   [300-200*Math.cos(turn),213-124*Math.sin(turn),t*360],
   [70+460*t,212-104*Math.sin(turn*2),26*Math.sin(turn*2)],
   [70+465*(.5-.5*Math.cos(pi*Math.min(1,t*1.26)))-36*Math.max(0,t-.81)*5,290-26*Math.sin(turn*3),t>.77?28*Math.sin((t-.77)*19):0]
  ][key];
  return {x,y,r:(Math.round(r)%360+360)%360,s:1,m:0,a:0,p:0}
 }
 function deal(n,k,a){
  const each=Math.max(5,Math.ceil(120/n)),count=each*n;
  const owner=[],gap=Math.max(3,Math.floor(n/3)),last=seq(n,()=>-count);
  for(let block=0;block<each;block++){
   const pool=seq(n);
   for(let t=0;t<n;t++){
    const i=owner.length,id=pick(pool.filter(j=>i-last[j]>=gap));
    owner.push(id);last[id]=i;pool.splice(pool.indexOf(id),1)
   }
  }
  const all=seq(count,i=>{
   const ref=draft(i,count,k);
   return {...ref,a,m:owner[i]&&Math.random()<.19?1+Math.floor(Math.random()*(mood.length-1)):0,ref,who:owner[i],book:Pad.blank(),done:false}
  });
  for(let j=1;j<n;j++){const f=pick(all.filter(f=>f.who===j));if(Math.random()<.45)f.a=pick(seq(actors.length));else f.p=1+Math.floor(Math.random()*(prop.length-1))}
  return {all,mine:shuffle(all.filter(f=>!f.who))}
 }
 const pathsCache=new Map();
 function actor(g,f){
  const {x,y,r,s,a,m,p}=f,C=colors[a],I='#233d38',white='#fffdf7';
  g.save();g.translate(x,y);g.rotate(r*Math.PI/180);g.scale(s,s);
  const dot=(x,y,r,c,w=0)=>circle(g,x,y,r,c,I,w);
  const path=(d,c='',w=3,stroke=I)=>{
    if(!pathsCache.has(d))pathsCache.set(d,new Path2D(d));
    const b=pathsCache.get(d);
    if(c){g.fillStyle=c;g.fill(b)}
    if(w){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(b)}
  };
  const shine=()=>path('M-32 -17Q-29 -26 -19 -29','',5,'#ffffff9c');
  const leaf=()=>{path('M0 -39Q3 -49 11 -55','',4);path('M-1 -43Q-18 -64 -35 -56Q-29 -36 -1 -43Z','#68b67d');path('M-4 -43L-24 -51','',2,'#347758')};
  if(a===0){
   dot(0,0,44,'#ffa341',3);
   path('M-1 -44Q1 -64 25 -56Q22 -40 -1 -44Z','#83c583',2.8);
   path('M-2 -44L-6 -51','',3);
   path('M-28 -19Q-25 -24 -19 -26','',5,'#fff0ca');
  }else if(a===1){
   path('M0 -37C41 -60 57 -17 41 12Q27 55 0 41Q-32 55 -44 5C-55 -31 -29 -53 0 -37Z',C);
   path('M-8 -36Q1 -30 9 -36','',2);leaf();shine();path('M26 23Q34 11 36 1','',4,'#6ca73b')
  }else if(a===2){
   path('M-47 2Q-47 -40 0 -41Q48 -43 48 2Q45 43 0 43Q-47 43 -47 2Z','#ff7261');
   path('M-35 -33L-15 -44L-24 -54L-4 -47L1 -59L10 -48L30 -51L19 -40L36 -31L9 -35L-3 -24L-10 -36Z','#75b852');
   path('M-32 -14Q-31 -21 -24 -25','',5,'#ffffffad');path('M13 34Q32 28 36 16','',4,'#db443e')
  }else if(a===3){
   dot(0,0,46,'#85ce87',3);
   path('M-23 -37Q-43 -3 -24 35M23 -37Q43 -3 24 35M0 -43Q-6 -33 0 -24M1 26Q-3 35 0 43','',6,'#318260');
   path('M-26 -30L-30 -23M-35 -14L-36 -10','',3,'#fff9')
  }else if(a===4){
   dot(0,0,46,white,3);
   path('M-12 -43L-15 -30L0 -22L15 -30L12 -43ZM-17 42L-9 30H9L17 42ZM-44 -15L-31 -8L-33 10L-44 13ZM44 -15L31 -8L33 10L44 13Z',I,2);
   path('M-15 -30L-31 -8M15 -30L31 -8M-33 10L-9 30M33 10L9 30','',2,'#68857e')
  }else if(a===5){
   path('M-17 40L-20 49L-29 49M18 40L21 49H30','',5,'#c76527');
   dot(0,0,46,'#ffda53',3);path('M-16 -43Q-24 -63 -5 -52Q13 -68 12 -45','#ffbd31');
   path('M-35 9Q-56 -1 -50 16Q-39 32 -30 20M35 9Q56 -1 50 16Q39 32 30 20','#ffca39',2.4);
   path('M-10 6Q0 1 10 6L0 15Z','#ff822e',2.2)
  }else if(a===6){
   path('M-51 17Q-10 -76 13 -47Q84 43 35 43H-31Q-62 43 -51 17Z',white);
   rect(g,-16,24,32,19,4,I);path('M-10 38L-5 30M3 38L8 30','',2,'#719575');
   path('M-8 -33L-4 -36M5 -27L9 -25M-17 -20L-14 -22','',2.8,'#beb6a3')
  }else if(a===7){
   path('M-45 0L-44 -56L-14 -39Q0 -44 14 -39L44 -56L45 0Q46 43 0 43Q-46 43 -45 0Z',C);
   path('M-38 -44L-37 -26L-23 -35ZM38 -44L37 -26L23 -35Z','#f47f70',0);
   path('M-9 -37L-7 -27M0 -39V-24M9 -37L7 -27','',4,'#db7942');
   path('M-31 5L-53 0M-31 12L-52 17M31 5L53 0M31 12L52 17','',2.3);dot(0,6,3,I)
  }else if(a===8){
   dot(0,0,47,'#e79b4d',3);
   path('M-43 0Q-48 -12 -35 -21Q-34 -37 -18 -37Q-10 -48 3 -41Q18 -47 29 -31Q47 -26 42 -8Q50 3 38 13Q38 30 21 31Q11 44 0 36Q-14 45 -24 30Q-44 29 -38 13Q-46 9 -43 0Z','#fa9bb0',2);
   dot(0,0,10,'#ffe4a4',2);path('M-24 -22L-19 -27M3 29L9 25M30 -14L33 -8','',4,white);
   path('M-31 10L-26 15M4 -29L11 -25M20 20L27 15','',4,'#297986')
  }else if(a===9){
   path('M-44 28C-84 17 -64 -30 -38 -23C-30 -65 22 -58 30 -30C68 -36 80 20 46 28Z',white);
   path('M-48 18Q-6 27 47 17','',5,'#c3e5ee');path('M-30 -26Q-22 -43 -8 -40','',4,'#c3e5ee')
  }else if(a===10){
   path('M-58 -9Q-25 -56 28 -33Q58 -24 57 -6Q68 6 54 10Q18 57 -34 29Q-52 21 -58 9Q-70 -1 -58 -9Z','#ffe169');
   path('M-39 -14Q-29 -25 -15 -27','',4,white);path('M30 19L34 15M38 11L40 9','',3,'#d99e32')
  }else if(a===11){
   path('M-52 14Q-58 -45 -4 -41Q58 -46 54 3Q51 41 5 41Q-51 54 -52 14Z','#e8b975');
   for(const [x,y] of [[-28,-22],[12,-29],[34,10],[-32,23],[22,24]]){dot(x,y,3,'#b87b44');dot(x,y+2,1.8,'#f2d293')}
   path('M-17 -26L-12 -28','',4,'#fce3a5')
  }else if(a===12){
    for(const d of [-1,1]){g.save();g.scale(d,1);path('M8 -29Q9 -72 25 -69Q40 -65 28 -23Z',white);path('M18 -38Q23 -65 26 -58Q29 -53 23 -36Z','#fca8ae',0);g.restore()}
    path('M-46 0Q-42 -40 0 -38Q44 -39 46 1Q53 39 0 40Q-52 40 -46 0Z',white);dot(0,5,3,'#ed8994')
  }else if(a===13||a===14){
    const bear=a===13?'#b87a50':I;
    for(const d of [-1,1]){dot(d*33,-31,16,bear,3);if(a===13)dot(d*33,-31,9,'#ffc898')}
    dot(0,0,44,a===13?'#cd9267':white,3);
    if(a===14)for(const d of [-1,1])dot(d*18,-5,12,'#48605a');
    dot(0,12,13,'#ffe5be');dot(0,5,4,I)
  }else if(a===15){
    path('M-40 16Q-70 5 -57 30Q-48 41 -32 34M40 16Q70 5 57 30Q48 41 32 34','#abcfdc');
    path('M-46 6Q-43 -43 0 -43Q43 -43 46 6Q50 43 0 42Q-50 43 -46 6Z','#e3f6f7');
    path('M-32 8L-45 4M-32 13L-46 16M32 8L45 4M32 13L46 16','',2);dot(0,5,3,I)
  }else if(a===16){
    path('M-40 -6Q-60 -51 -17 -38M40 -6Q60 -51 17 -38','#eb8291');
    dot(0,0,43,'#ffb4bc',3);rect(g,-12,6,24,15,8,'#f18994');for(const d of [-1,1])dot(d*5,13,2.5,I)
  }else if(a===17){
    path('M-43 36V-1C-43 -60 43 -60 43 -1V36Q31 51 20 36Q10 51 0 36Q-11 51 -22 36Q-34 51 -43 36Z','#f5f3ff');shine()
  }else if(a===18){
    dot(0,0,42,'#c1b5f7',3);path('M-37 -17Q-83 -8 -60 9Q-33 34 43 25Q88 19 41 -8Q82 35 -36 13Q-67 5 -37 -17Z','#ffe293',2.8);
    path('M-27 -27Q-12 -20 13 -20','',5,'#f6ecff')
  }else if(a===19){
    path('M-49 27L-35 -29Q-30 -41 0 -41Q30 -41 35 -29L49 27Q45 43 0 43Q-45 43 -49 27Z','#ffdf91');
    path('M-38 -20Q2 -7 38 -20L35 -30Q31 -43 0 -43Q-31 -43 -35 -30Z','#c27643');dot(0,-43,10,'#f46258',2.5);path('M0 -51Q4 -62 12 -59')
  }else if(a===20){
    path('M-43 0Q-60 -43 0 -40Q60 -43 43 0Q26 47 0 47Q-26 47 -43 0Z','#fa797d');
    path('M-30 -38L-10 -43L-9 -55L4 -47L21 -54L16 -41L33 -35L11 -31L3 -22L-8 -32Z','#75b46d');
    for(const [x,y]of [[-28,-21],[28,-21],[-25,17],[25,17],[0,31]])dot(x,y,2,'#ffde95')
  }else if(a===21){
    path('M-41 -11C-76 -58 76 -58 41 -11V34Q41 43 30 43H-30Q-41 43 -41 34Z','#e49c52');
    path('M-33 -14C-59 -44 59 -44 33 -14V33H-33Z','#fff0cf',0);rect(g,-12,-35,24,13,4,'#ffd25e')
  }else if(a===22){
    path('M-18 -21L-6 -48Q0 -59 6 -48L18 -21L48 -18Q60 -16 50 -6L29 14L34 43Q36 54 25 48L0 35L-25 48Q-36 54 -34 43L-29 14L-50 -6Q-60 -16 -48 -18Z','#ffda67');
    path('M-4 -32L0 -40','',4,white)
  }else{
    path('M-39 16C-70 -69 70 -69 39 16Q65 37 39 42Q26 42 24 30Q14 55 0 34Q-14 55 -24 30Q-26 42 -39 42Q-65 37 -39 16Z','#fe8f88');
    shine();dot(0,12,8,'#ffbeaa',2);dot(0,12,3,I)
  }
  for(const d of [-1,1]){
    const X=d*18,eye=a===14?white:I;
    g.save();g.translate(X,-5);
    if(m===3||m===1&&d>0||m===5)path(m===3?'M-6 0Q0 6 6 0':'M-6 0Q0 -9 6 0','',3.5,eye);
    else if(m===7)path('M0 7L-7 0C-11 -9 -3 -10 0 -6C3 -10 11 -9 7 0Z','#e33856',1.4);
    else if(m===9)path('M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z','#ffed88',2);
    else if(m===11)path('M0 0Q5 -4 3 2Q0 8 -5 3Q-11 -5 -1 -8Q8 -9 8 4','',2.6,eye);
    else{dot(0,0,m===2?6:m===8?2.9:4.3,eye);if(m!==8&&a!==14&&a!==0)dot(-1.3,-1.6,1.45,white)}
    if(m===4)path('M'+(d*6)+' -13L'+(-d*6)+' -7');
    if(m===6)path('M0 4Q-9 17 0 17Q9 17 0 4Z','#85dafa',1.4);
    else if(![4,8].includes(a)){g.save();g.globalAlpha=.66;rect(g,-8,10,14,6,3,'#f77c71');g.restore()}
    g.restore()
  }
  if(![5,8,16,23].includes(a)){
   if(m===2||m===3)dot(0,13,m===2?6:3.5,'#c46050',2.6);
   else if(m===8)path('M-5 12H5');
   else if(m===10)path('M-9 9H9Q8 27 0 23Q-8 24 -9 9Z','#ff8a92',2.6);
   else if(m===5)path('M-9 9H9Q0 26 -9 9Z','#e76766',2.5);
   else path(m===4||m===6?'M-7 16Q0 6 7 16':[7,12,13,14,15].includes(a)?'M-10 11Q-5 19 0 9Q5 19 10 11':'M-6 9Q0 16 6 9')
  }
  if(p===6){
   for(let i=0;i<6;i++){let t=i*Math.PI/3;dot(31+10*Math.cos(t),-34+10*Math.sin(t),7,'#ffb6c8',2)}
   dot(31,-34,6,'#ffd250',2)
  }
  if(p===7){path('M-44 -5C-52 -70 52 -70 44 -5','',7);for(const d of [-1,1]){rect(g,d*44-8,-14,16,30,6,I);rect(g,d*44-5,-11,10,24,4,'#92e1da')}}
  if(p===8)path('M-35 -35H35V-42H22V-68H-22V-42H-35Z',I),rect(g,-21,-51,42,8,2,'#ffb84e');
  if(p===9){path('M30 30V-61M30 30Q30 42 40 35');path('M-9 -52Q28 -101 69 -52Q56 -59 45 -52Q30 -59 17 -52Q4 -59 -9 -52Z','#80bfde');path('M16 -54Q22 -78 30 -75Q39 -76 45 -54','',2,white)}
  if(p===10){path('M0 35L-20 25Q-27 37 -19 46L0 36L19 46Q27 37 20 25Z','#e45253');dot(0,35,6,'#ffb593',2)}
  if(p===11)for(const d of [-1,1]){g.save();g.scale(d,1);path('M39 19Q30 -11 67 -22Q73 -8 58 0Q72 5 54 13Q58 23 39 19Z',white,2.4);g.restore()}
  if(p===12){path('M38 16Q56 0 54 -22');path('M54 -19C12 -73 93 -77 54 -19Z','#ff7676');dot(50,-50,3,white)}
  if(p===13){path('M-38 -33Q-54 -56 12 -57Q35 -59 41 -42Q-2 -30 -38 -33Z','#74aecc');path('M5 -57L11 -65','',6);path('M-28 -43L-16 -49','',3,white)}
  if(p===14){path('M36 31L57 -19','',5);path('M59 -41L63 -30L75 -28L65 -20L68 -9L57 -15L46 -12L49 -24L43 -32L55 -31Z','#ffe06b',2.5)}
  if(p===15){rect(g,-51,-15,15,46,6,I);rect(g,-49,-13,11,41,4,'#81c8ad');path('M-34 24Q-22 32 13 33','',5,'#2c7468');rect(g,10,24,33,23,6,I);rect(g,13,27,27,17,4,'#79d0aa');path('M14 34H40','',2,I)}
  if(p===1){
    path('M-23 -42L-32 -68L-11 -58L0 -75L11 -58L32 -68L23 -42Q0 -36 -23 -42Z','#ffda4d');
    path('M-21 -47Q0 -42 21 -47','',2,'#d88f26');dot(0,-55,4,'#ef6953',1.6);
    for(const d of [-1,1])dot(32*d,-68,3.4,'#ffe579',1.8)
  }
  if(p===2){for(const d of [-1,1]){dot(d*18,-5,13,'#d5f4ff45',3);path('M'+(d*18-9)+' -8l5 -5','',2,white)}path('M-5 -6H5M-31 -7L-39 -10M31 -7L39 -10')}
  if(p===3){path('M-36 26Q0 36 36 26L36 40L58 59L35 66L22 43Q-7 51 -36 39Z','#df6449');path('M-21 31V41M-12 32V42M34 54L46 50','',3,'#fff4cf')}
  if(p===4){path('M0 -40Q-30 -68 -28 -45L-24 -29Q-21 -21 0 -40Q30 -66 28 -43L23 -26Q15 -26 0 -40Z','#f87da5');dot(0,-40,7,'#ffb8cd',2.6)}
  if(p===5){path('M46 -59Q65 -65 79 -48L46 -30Z','#e46540');path('M46 23V-59');dot(46,-59,3,'#ffe564',2);path('M54 -51L62 -48L54 -44Z',white,0)}
  g.restore()
 }
 function scene(cv,f,editing=false){
   const g=ctx(cv,600,420);
   g.fillStyle='#dcf0eb';g.fillRect(0,0,600,420);
   rect(g,26,29,548,276,12,'#c5dcd4');rect(g,26,24,548,275,12,'#fffaf0');
   for(let i=0;i<8;i++)rect(g,26,64+30*i,548,1.5,0,'#e5e7dc');
   rect(g,74,25,1.5,273,0,'#f4c6ad');
   for(let i=0;i<7;i++)circle(g,48,50+i*37,5,'#d1e5de');
   for(const x of [86,462]){g.save();g.translate(x,24);g.rotate(x===86?-.12:.13);rect(g,-35,-10,70,20,1,'#f7d696bb');g.restore()}
   rect(g,0,308,600,112,0,'#f6d4a5');rect(g,0,310,600,4,0,'#dfb580');
   for(let i=0;i<4;i++)rect(g,0,334+i*26,600,1.5,0,'#eaba83');
   g.save();g.translate(f.x,384);g.scale(.62+f.y/800,.10);circle(g,0,0,48,'#85573633');g.restore();
   if(editing){
     g.save();g.globalAlpha=.19;actor(g,{...f.ref,a:f.a});g.restore();
     g.setLineDash([7,7]);circle(g,f.ref.x,f.ref.y,57,'','#76a79c',2);g.setLineDash([])
   }
   actor(g,f);if(!editing)Pad.draw(g,f.book.lines);return g
 }
 // 一轮袋子抽空再洗牌。造型只换主角、表情、道具，保留每张的构图和线稿。
 function dress(f,last=[]){
   const actorsLeft=seq(actors.length).filter(i=>i!==f.a&&!last.slice(-4).includes(i));
   const a=Deck.take('actorBag',seq(actors.length),{avoid:seq(actors.length).filter(i=>!actorsLeft.includes(i))});
   const options=seq(mood.length*(prop.length-1));
   const id=Deck.take('costume.'+a,options,{avoid:options.filter(i=>i%mood.length===f.m&&1+Math.floor(i/mood.length)===f.p)});
   return {a,m:id%mood.length,p:1+Math.floor(id/mood.length)}
 }
 return {actors,paths,prop,mood,deal,scene,actor,dress}
})();
