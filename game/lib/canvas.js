const icons={
 pencil:'M4 16 16 4l4 4L8 20l-5 1z M13 7l4 4 M4 16l4 4 M16 4l1.4-1.4q1-1 2 0l2 2q1 1 0 2L20 8',
 pen:'M3 6h18 M3 12h18 M3 18h18',
 erase:'M3 14l10-11q1-1 2 0l6 6q1 1 0 2L12 21H8l-5-5q-1-1 0-2z M7 10l9 9 M12 21h10',
 undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',
 redo:'M15 5l6 6-6 6 M20 11H10q-7 0-7 8',
 lift:'M12 17V3m-6 6 6-6 6 6 M4 20h16',
 trash:'M4 6h16 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7 M14 10v7',
 right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',play:'M7 4v16l13-8z',
 repeat:'M4 5v6h6 M4 11a8 8 0 1 1 1.8 6.1',
 clock:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 7v5l3 2',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 star:'M12 3v18 M3 12h18 M5.5 5.5l13 13 M5.5 18.5l13-13',
 list:'M9 4h6v4H9z M9 6H5v15h14V6h-4 M9 12h6 M9 16h4',
 check:'M4 12l5 5L20 6',send:'M3 4l18 8-18 8 3-8z M6 12h9'
};
const icon=k=>`<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[k]}"/></svg>`;
const intro=(id,title,caption)=>`<section class="intro"><div><h2>${title}</h2><p>${caption}</p></div>${svg(catalog.find(x=>x[0]===id))}</section>`;
const steps=(n,current)=>`<div class="steps" aria-label="第 ${current} 步，共 ${n} 步">${seq(n,j=>`<i class="${j<current-1?'passed':j===current-1?'current':''}"></i>`).join('')}</div>`;


const Pad=(()=>{
 const ink='#133e39',palette=[ink,'#d54228','#1860b7','#149055','#f39c13','#924db3','#98462b','#ec5799','#23a7bb','#8ca54b','#787f89','#282533'];
 const blank=()=>({lines:[],undo:[],redo:[]});
 function stroke(g,s,ratio=1){
  const p=s.p,m=Math.ceil(p.length*ratio);
  if(!m)return;
  if(m===1){circle(g,...p[0],s.w/2,s.c);return}
  g.beginPath();g.strokeStyle=s.c;g.lineWidth=s.w;g.lineCap=g.lineJoin='round';g.moveTo(...p[0]);
  for(let j=1;j<m-1;j++)g.quadraticCurveTo(...p[j],(p[j][0]+p[j+1][0])/2,(p[j][1]+p[j+1][1])/2);
  g.lineTo(...p[m-1]);g.stroke();
 }
 function draw(g,lines,f=1){const x=f*lines.length;for(let i=0;i<x&&i<lines.length;i++)stroke(g,lines[i],Math.min(x-i,1))}
 function page(cv,lines,f=1){
   const g=ctx(cv,600,420);
   g.fillStyle='#fffefa';g.fillRect(0,0,600,420);
   g.fillStyle='#d5e4df';
   for(let i=18;i<600;i+=30)for(let j=16;j<420;j+=30)g.fillRect(i,j,1.75,1.75);
   draw(g,lines,f);return g
 }
 function distance(p,s){
  let best=1e6;
  s.p.forEach(([x,y],i)=>{
    const [u,v]=s.p[i+1]||[x,y],t=clamp(((p[0]-x)*(u-x)+(p[1]-y)*(v-y))/((u-x)**2+(v-y)**2||1),0,1);
    best=Math.min(best,Math.hypot(x+t*(u-x)-p[0],y+t*(v-y)-p[1]))
  });return best
 }
 const colors=['墨绿','珊瑚红','海蓝','青绿','橙黄','紫','栗棕','粉','湖蓝','草绿','灰','炭黑'];
 function ui(){
   const tools=['pen','erase','undo','redo','lift','trash'];
   return `<div class="pad"><div class="paperboard"><canvas class="stagepic touch" aria-label="手绘画布"></canvas></div>
    <div class="instruments">
     <div class="shape-pick" role="group" aria-label="线条和图形">${['自由笔','直线','方框','圆形'].map((name,i)=>`<button type="button" data-shape="${i}" aria-pressed="${i===0}">${['〰','╱','▢','◯'][i]} ${name}</button>`).join('')}</div>
     <div class="paints" role="group" aria-label="画笔颜色">${palette.map((c,i)=>`<button type="button" data-col="${i}" aria-label="${colors[i]}" title="${colors[i]}"><i style="background:${c}">${icon('check')}</i></button>`).join('')}</div>
     <div class="tools" role="group" aria-label="画板工具">${['中笔','擦笔','撤销','重做','笔尖↑','清空'].map((x,i)=>`<button type="button" data-tool="${i}" title="${['切换画笔粗细','擦除一整笔','撤销上一步','恢复上一步','指尖上方落笔，避免挡住线条','清空画布，可以撤销'][i]}">${icon(tools[i])}<span>${x}</span></button>`).join('')}</div>
    </div></div>`
 }
 function board(root,book,change=()=>{},custom=null,allowed=()=>true,live=()=>{}){
  const node=root.querySelector('.pad'),cv=node.querySelector('canvas'),cs=[...node.querySelectorAll('[data-col]')],ts=[...node.querySelectorAll('[data-tool]')];
  const shapes=[...node.querySelectorAll('[data-shape]')];
  let shape=0,anchor=null;
  function outline(x,y){
    const [u,v]=anchor;
    if(shape===1)return [anchor,[x,y]];
    if(shape===2)return [anchor,[x,v],[x,v],[x,y],[x,y],[u,y],[u,y],anchor];
    const ellipse=seq(49,i=>{
      const t=i*Math.PI/24;
      return [Math.round((u+x+(x-u)*Math.cos(t))/2),Math.round((v+y+(y-v)*Math.sin(t))/2)]
    });
    return ellipse
  }
  let line=null,eraser=false,index=0,size=1,offset=!!recall('lift',false),pressed=false,initial=null,canMove=()=>false,move,release;
  function refresh(pos){
   const g=custom?custom(cv):page(cv,[]);
   draw(g,book.lines);
   if(pos&&offset&&!eraser){circle(g,...pos,8,'','#ffffff',3);circle(g,...pos,9,'',ink,1)}
   ts[0].querySelector("span").textContent=['细笔','中笔','粗笔'][size];ts[0].querySelector('svg').style.strokeWidth=[1,2.4,4][size];ts[2].disabled=!book.undo.length;ts[3].disabled=!book.redo.length;ts[5].disabled=!book.lines.length;
  }
  function status(){
    cs.forEach((b,i)=>b.setAttribute('aria-pressed',i===index&&!eraser));
    shapes.forEach((b,i)=>b.setAttribute('aria-pressed',i===shape&&!eraser));
    ts[1].setAttribute('aria-pressed',eraser);ts[4].setAttribute('aria-pressed',offset);
    ts[4].setAttribute('aria-label','笔尖上移，避免手指挡住线条');

  }
  const p=e=>{const [x,y]=point(e,cv,600,420);return [Math.round(x),Math.round(offset&&!eraser?Math.max(0,y-22*600/cv.getBoundingClientRect().width*Math.min(1,(420-y)/80)):y)]};
  const commit=previous=>{book.undo.push(previous);if(book.undo.length>80)book.undo.shift();book.redo=[]};
  function extend(e){
   if(!pressed)return;
   if(pressed==='carry'){move(e);refresh();return}
   const pt=p(e);
   if(eraser){
    for(let i=book.lines.length-1;i>=0;i--){
     const s=book.lines[i];if(distance(pt,s)<13+s.w/2){book.lines.splice(i,1);break}
    }
   }else if(shape){line.p=outline(...pt)}else{
     const [x,y]=line.p.at(-1);if(Math.hypot(pt[0]-x,pt[1]-y)>1.1&&line.p.length<3500)line.p.push(pt)
   }
  }
  function end(e){
   if(!pressed||!allowed())return;
   if(e.type==='pointerup'&&pressed!=='carry')extend(e);
   if(pressed==='carry'){pressed=false;release();refresh();return}
   if(e.type==='pointercancel'||e.type==='lostpointercapture')book.lines=initial;
   else if(!eraser||initial.length!==book.lines.length)commit(initial);
   pressed=false;line=null;refresh();change()
  }
  drag(cv,e=>{
    if(!allowed())return;
    if(canMove()){pressed='carry';move(e);refresh();return}
    pressed=true;initial=book.lines.slice();
    if(!eraser){anchor=p(e);line={p:[anchor],w:[3.4,7,15][size],c:palette[index]};book.lines.push(line)}
    else extend(e);
    live();refresh(p(e))
  },e=>{
    if(!pressed||!allowed())return;
    const samples=e.getCoalescedEvents?.();if(samples?.length&&pressed!=='carry')samples.forEach(extend);
    extend(e);live();refresh(pressed==='carry'?null:p(e))
  },end);
  shapes.forEach((b,i)=>b.onclick=()=>{if(pressed||!allowed())return;shape=i;eraser=false;status()});
  cs.forEach((b,i)=>b.onclick=()=>{if(pressed||!allowed())return;index=i;eraser=false;status()});
  ts.forEach((b,i)=>b.onclick=()=>{
   if(pressed||!allowed())return;
   if(i===0){size=(size+1)%3;eraser=false}
   if(i===1)eraser=!eraser;
   if(i===2&&book.undo.length){book.redo.push(book.lines);book.lines=book.undo.pop();change()}
   if(i===3&&book.redo.length){book.undo.push(book.lines);book.lines=book.redo.pop();change()}
   if(i===4){offset=!offset;remember('lift',offset)}
   if(i===5&&book.lines.length){const prev=book.lines;book.lines=[];commit(prev);change()}
   status();refresh()
  });
  status();refresh();
  return {cv,refresh,setMove(test,doMove,doRelease){canMove=test;move=doMove;release=doRelease}}
 }
 return {blank,page,board,ui,draw,stroke,ink}
})();
