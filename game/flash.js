// 浏览器与裁判执行同一个函数。局内时间仅在 advance 中前进，跳过动画帧不会改变判定。
// 防止同一局多个端的随机内容因本地历史或渲染差异而改变。
function startFlash({k,seed,ascending,round,q,document,show,score=0}){
  let state=seed>>>0,at=0,alarm=null,result=null,input=null;
  const Math=Object.create(globalThis.Math);
  Math.random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  /* RULES */
  const Deck={take:(key,items)=>pick(items)},Times={now:()=>at};
  const {names,rules,p,bird,scatter,grade,estimate,bridgeScore,bridgeX,leaves,timed}=Glance;
  const title=i=>`<header><b>${round+1} / 15　${names[i]}</b><span class="pill">${score} 分</span></header>`;
  const stop=()=>{},cancelClock=()=>alarm=null,permit=()=>()=>!result;
  function countdown(end,ms,done,tick){alarm={end,ms,done,tick,rail:q('.line i')}}
  function finish(score,time,message,detail){result={score,time,message,detail,at}}
  function advance(t){
    if(!Number.isFinite(t)||t<at||result)return;
    while(alarm&&t>=alarm.end){
      const a=alarm;alarm=null;at=Math.max(at,a.end);a.done();
    }
    at=t;
    if(alarm){
      const {ms,end,tick,rail}=alarm;
      const left=clamp(end-at,0,ms);
      if(rail&&k!==10&&k!==11){
        rail.style.width=(left/ms*100).toFixed(2)+'%';
        rail.classList.toggle('urgent',left<=ms*.22)
      }
      tick(ms-left)
    }
  }
  const events=[],started=globalThis.performance.now();
  function send(type,i){
    const time=Math.max(at,Math.floor(globalThis.performance.now()-started));
    advance(time);
    if(result||events.length>=320)return;
    events.push([time,type,i]);input(type,i);advance(time);
  }
   function play(k){
  const detail={};let penalty=0;
  let live=true,started=0,truth=0,value=0,paintFinal=()=>{},click=()=>{},set=()=>{},timeout=()=>{},duration=p.cup,update=()=>{};


  show(`${title(k)}<p id="goal">${rules[k]}</p>${bar(1)}<div id="arena"><canvas class="gameimg touch"></canvas></div><div id="actions" class="gap"></div>`,
  {});
  const cv=q('canvas'),g=ctx(cv,600,400),host=q('#arena'),tools=q('#actions'),clock=q('.line i'),valid=permit();
  const bg=()=>{g.fillStyle='#dcf1ef';g.fillRect(0,0,600,400)};
  const actionForStep=()=>live&&valid();
    input=(type,i)=>{if(!actionForStep())return;
      if(type==='tap')click(i);
      if(type==='go'){
        if(k===0||k===15){const s=q('input');if(!s||!s.oninput)return;s.value=i;s.oninput()}
        set()
      }
    };
  const elapsed=()=>clamp(Times.now()-started+penalty,0,duration);
  function end(score,message,spent=elapsed()){
    if(!live)return;live=false;cancelClock();stop();cv.onpointerdown=null;clock.style.width='100%';
    score=grade(score);paintFinal();
    host.querySelectorAll('button').forEach(b=>{b.disabled=true;b.style.opacity=1});
    const time=timed(k)&&(score||Number.isFinite(detail.error))?Math.round(spent):0;
    finish(score,time,message,detail);q('#goal').textContent=message;
    tools.innerHTML='';
  }
  const goal=t=>q('#goal').textContent=t;
  function options(list,cols=2){tools.innerHTML=`<div class="grid${cols}">${list.map((s,i)=>gbutton('tap:'+i,s)).join('')}</div>`}
  function arm(){
   countdown(started+duration-penalty,duration,()=>{clock.style.width='0';update(duration);timeout()},t=>update(t))
  }
  function timer(){penalty=0;started=Times.now();clock.style.width='100%';arm()}
  function phase(ms,done,tick=()=>{}){
   duration=ms;timeout=done;update=tick;timer()
  }
  function grid(values,cols){
    host.innerHTML=`<div class="eyebox" style="--cols:${cols}">${values.map((s,i)=>gbutton('tap:'+i,s,'','aria-label="第 '+(i+1)+' 格"')).join('')}</div>`;
    return [...host.querySelectorAll('button')]
  }
  const choose=(list,answer,ms,word='答案是 ' )=>{
    options(list);click=i=>end(i===answer?100:0,(i===answer?'答对了。':'')+word+list[answer]);
    phase(ms,()=>end(0,'时间到。'+word+list[answer]))
  };
  bg();
  if(k===0||k===1){
   const juice=!k,unit=juice?'%':' 只';
   duration=juice?p.cup:p.flock;
   truth=juice?Deck.take('cup',seq(81,i=>i+10)):Deck.take('birds',seq(p.birds[1]-p.birds[0]+1,i=>p.birds[0]+i));
   const flock=juice?[]:scatter(truth,5,4);
   const color=pick(['#f68839','#d75789','#81aa40']);
   const picture=(done=false)=>{
    bg();
    if(juice){rect(g,206,32,188,336,9,'#26413d');rect(g,210,36,180,328,6,'#fffef8');g.fillStyle=color;g.fillRect(210,364-truth*3.28,180,truth*3.28);
     if(done){g.fillStyle='#173731';g.fillRect(190,362-value*3.28,220,4);textAt(g,'你 '+value+'%',483,clamp(364-value*3.28,40,360),23)}
    }else flock.forEach(([x,y,r],i)=>{bird(g,x,y,r);if(done)textAt(g,i+1,x,y-2,20)})
   };
   picture();paintFinal=()=>picture(true);
   timeout=()=>{
    if(!juice){
      let answer='';
      goal('刚才有几只小鸟？');
      host.innerHTML='<output class="bird-num" aria-live="polite">—</output>';
      tools.innerHTML='<div class="grid3 digits">'+[1,2,3,4,5,6,7,8,9,10,0,11].map(d=>d===11?gbutton('go','确定','primary','disabled'):gbutton('tap:'+d,d===10?'退格':d)).join('')+'</div>';
      click=i=>{
        if(i===10)answer=answer.slice(0,-1);
        else if(answer.length<2)answer+=String(i);
        q('output').textContent=answer||'—';q('[data-act=go]').disabled=!answer
      };
      paintFinal=()=>{host.replaceChildren(cv);picture(true)};
      set=()=>{if(answer)end(estimate(false,detail.error=Math.abs(truth-Number(answer))),'你数了 '+Number(answer)+' 只，实际 '+truth+' 只。')};
      return phase(5000,()=>end(0,'时间到，一共有 '+truth+' 只。'))
    }
    bg();value=50;goal('杯里还剩百分之几？');textAt(g,'还剩几成？',300,197,38);
    tools.innerHTML=`<div class="between">${gbutton('tap:0','−')}<output class="score">${value}${unit}</output>${gbutton('tap:1','＋')}</div><input type="range" aria-label="你的估计" min="0" max="100" value="${value}">${gbutton('go','确定','primary')}`;
    const s=q('input');s.oninput=()=>{if(!actionForStep())return;value=+s.value;q('output').textContent=value+unit};
    click=i=>{s.value=value+(i?1:-1);s.oninput()};
    set=()=>end(estimate(true,detail.error=Math.abs(truth-value)),'你估 '+value+unit+'，实际 '+truth+unit+'。');
    phase(5000,()=>end(0,'时间到，实际是 '+truth+unit+'。'))
   }
  }else if(k===2||k===3||k===6){
    cv.hidden=true;
    const size=k===2?p.duck:k===3?p.grid:p.cols;
    const amount=k===6?p.balls:size*size;
    const lit=shuffle(seq(amount)).slice(0,k===3?(detail.lights=pick(p.lights)):1),target=k===2?Deck.take('duck'+amount,seq(amount)):lit[0],numbers=shuffle(seq(amount,i=>i+1)),chosen=new Set;
    host.innerHTML=`<div class="eyebox eyek${k}" style="--cols:${size}">${seq(amount,i=>gbutton('tap:'+i,k===2?'<canvas width="100" height="100"></canvas>':k===6?numbers[i]:'','', 'aria-label="'+(k===6?numbers[i]:'格子 '+(i+1))+'"')).join('')}</div>`;
    const cells=[...host.querySelectorAll('button')],mark=(i,color)=>cells[i].style.background=color;
    paintFinal=()=>{cells.forEach(b=>{b.disabled=true;b.style.opacity=1});if(k===3)lit.forEach(i=>mark(i,chosen.has(i)?'#a6e8b6':'#ffcc65'));if(k===2)mark(target,'#ffcd5e')};
    if(k===2){
     duration=p.search;let wrong=0;
     cells.forEach((b,i)=>bird(b.querySelector('canvas').getContext('2d'),50,51,39,i===target?-1:1));
     click=i=>{
       if(i===target){end(100-15*wrong,wrong?'找到了，点错 '+wrong+' 次。':'找到了！');return}
       cells[i].disabled=true;mark(i,'#ffb2a6');wrong++;
       if(wrong>=7)end(0,'黄色格子里的小鸭朝左。');else q('#goal').textContent='再找找，找朝左的那一只。'
     };
     timeout=()=>end(0,'时间到，看看黄色那格。')
    }else if(k===3){
     duration=p.show;goal('记住亮起的 '+lit.length+' 格。');
     lit.forEach(i=>mark(i,'#ffba36'));
     timeout=()=>{
       lit.forEach(i=>mark(i,''));
       const hint=()=>goal('点回刚才亮的格子　'+chosen.size+' / '+lit.length);
       hint();tools.innerHTML=gbutton('go','核对','primary','disabled');
       click=i=>{
         if(chosen.has(i))chosen.delete(i);else if(chosen.size<lit.length)chosen.add(i);
         mark(i,chosen.has(i)?'#87c8ec':'');cells[i].setAttribute('aria-pressed',chosen.has(i));
         hint();q('[data-act=go]').disabled=chosen.size!==lit.length
       };
       set=()=>{
         const right=lit.filter(i=>chosen.has(i)).length;
         chosen.forEach(i=>{if(!lit.includes(i))mark(i,'#ffaba0')});
         end(100*right/lit.length,'记对 '+right+' / '+lit.length+' 格。黄色是漏掉的，红色是点错的。')
       };
       phase(8000,set)
     }
    }else{
     duration=p.bubble;let hit=0;
     const target=()=>ascending?hit+1:amount-hit;
     const hint=()=>goal((ascending?'从小到大':'从大到小')+' · 现在点 '+target()+(penalty?'　已扣 '+penalty/1000+' 秒':''));
     hint();
     tools.innerHTML='<div class="bubble-meta"><b>'+ (ascending?'1 → 25':'25 → 1')+'</b><output></output></div>';
     let tenth=-1;
     update=t=>{const v=Math.ceil((duration-t)/100);if(v!==tenth){tenth=v;q('output').textContent=(v/10).toFixed(1)+' 秒'}};
     timeout=()=>end(hit*100/amount,'按顺序点中 '+hit+' / '+amount+' 个，点错 '+penalty/500+' 次。');
     click=i=>{
       cells.forEach(b=>b.classList.remove('misstep'));
       if(numbers[i]===target()){
         hit++;cells[i].disabled=true;cells[i].classList.add('burst');
         if(hit===amount)timeout();else hint()
       }else{
         cells[i].classList.add('misstep');penalty+=500;hint();arm()
       }
     }
    }
  }else if(k===5){
   let trial=0,right=0,speed=0,answers=[];
   const base=shuffle(seq(p.fish[1]-p.fish[0]+1,i=>p.fish[0]+i));
   function ponds(){
    const side=pick([0,1]),numbers=seq(2,i=>base[trial]+(i===side?p.delta:0));
    const fish=numbers.map((v,i)=>scatter(v,4,4,286,354,i*304+5));
    const reveal=label=>{bg();rect(g,298,9,4,380,1,'#6ab1ab');fish.forEach((v,i)=>{v.forEach(([x,y,r])=>bird(g,x,y,r,i?-1:1,true));if(label)textAt(g,numbers[i]+' 条',148+i*304,374,25)})};
    tools.innerHTML='';q('#goal').textContent='第 '+(trial+1)+' / 3 次 · 哪边鱼更多？';reveal(false);
    duration=p.pond;click=()=>{};
    timeout=()=>{
      bg();textAt(g,'哪边更多？',300,200,34);options(['左边多','右边多']);
      click=i=>{
        click=()=>{};
        if(i===side){right++;speed+=elapsed()}
        answers.push((i===side?'✓ ':'× ')+numbers.join(' 比 '));trial++;
        if(trial<3){ponds();timer()}else{paintFinal=()=>reveal(true);end(right*100/3,'答对 '+right+' / 3　'+answers.join('　'),speed/Math.max(1,right))}
      };
      phase(2350,()=>click(-1))
    }
   }
   ponds()
  }else if(k===4){
   duration=4*516*1000/p.speed;truth=Deck.take('bridge',seq(19,i=>210+10*i));
   const colors=['#ba4826','#df7b38','#edbb61','#f6e3b6','#edbb61','#df7b38','#ba4826'];
   goal('白点停在桥的两头得 100 分，出桥 0 分。');
   update=t=>{
     bg();
     const w=p.bridge/7,x0=truth-p.bridge/2;
     for(let j=0;j<7;j++){
       const x=x0+w*j;
       rect(g,x,98,w,160,2,colors[j]);textAt(g,4-Math.min(j,6-j),x+w/2,126,18,j===0||j===6?'white':'#3e321c')
     }
     rect(g,0,251,600,12,0,'#44857e');rect(g,x0,259,p.bridge,13,3,'#925d3d');
     for(const x of [x0+5,x0+p.bridge-30])rect(g,x,270,25,70,4,'#ad7957');
     value=bridgeX(p,t);rect(g,value-36,199,72,39,9,'#155a53');rect(g,value-21,186,42,22,7,'#155a53');
     for(const side of [-20,20])circle(g,value+side,240,11,'#183a37');
     circle(g,value,184,9,'white','#153d36',3)
   };
   tools.innerHTML=gbutton('go','停！','primary');
   set=()=>{update(elapsed());const score=bridgeScore(p,value-truth);end(score,score===100?'压到桥头了！':score?'白点停在第 '+(4-Glance.bands.indexOf(score))+' 档。':'白点停在桥外了。')};
   timeout=()=>end(0,'车开走了。');
   cv.onpointerdown=tools.firstChild.onpointerdown=e=>{e.preventDefault();send('go',0)}
  }else if(k===7){
   let lane=1,hits=0,seen=0,played=false;const lanes=leaves(p),interval=p.fall;
   duration=interval*lanes.length;
   options(['左','中','右']);tools.firstChild.className='grid3';
   const change=i=>{update(clamp(Times.now()-started,0,duration));played=true;lane=i;Array.from(tools.querySelectorAll('button')).forEach((b,j)=>b.setAttribute('aria-pressed',j===lane))};
   click=change;
   cv.onpointerdown=e=>{e.preventDefault();send('tap',clamp(Math.floor(point(e,cv,600,400)[0]/200),0,2))};
   Array.from(tools.querySelectorAll('button')).forEach((b,i)=>{b.setAttribute('aria-pressed',i===lane);b.onpointerdown=e=>{e.preventDefault();send('tap',i)}});
   update=t=>{bg();const i=Math.min(lanes.length-1,Math.floor(t/interval));for(let c=0;c<3;c++)rect(g,c*200+10,8,180,385,10,c===lane?'#bfe6e0':'#f7fbf2');
    const y=30+320*(t/interval-i);while(seen<=i&&(seen<i||y>=325)){hits+=+(played&&lane===lanes[seen]);seen++}
    const x=lanes[i]*200+100+Math.sin(y/30)*25;g.beginPath();g.ellipse(x,y,15,28,.7,0,Math.PI*2);g.fillStyle='#df683b';g.fill();rect(g,lane*200+36,347,128,35,11,'#915434');textAt(g,hits+' / '+lanes.length,300,22,21)};
   timeout=()=>end(100*hits/lanes.length,'接住了 '+hits+' / '+lanes.length+' 片叶子。')
  }else if(k===8){
   const {code,choices}=Glance.codeSet();
   textAt(g,'取件码',300,122,26);textAt(g,code.split('').join(' '),300,215,66);
   duration=p.code;
   timeout=()=>{bg();textAt(g,'是哪一串？',300,190,38);choose(choices,choices.indexOf(code),3600,'取件码是 ')}
  }else if(k===9){
   const symbols=shuffle(['●','▲','★','☀','■','♥','✚','◆','☂']),pair=shuffle(seq(9)).slice(0,2),[a,b]=pair;
   const cells=grid(symbols,3),picked=[];
   duration=2250;timeout=()=>{
     cells.forEach(c=>{c.textContent='';c.style.visibility='hidden'});goal('记住原来的位置。');
     phase(p.blank,()=>{
       cells.forEach((c,i)=>{c.style.visibility='';c.textContent=symbols[i===a?b:i===b?a:i]});goal('哪两格换了座？');
       paintFinal=()=>pair.forEach(i=>cells[i].style.background='#ffca60');
       const done=()=>{const good=picked.filter(i=>pair.includes(i)).length;end(50*good,'猜中 '+good+' 格。'+symbols[a]+' 和 '+symbols[b]+' 换了座。')};
       click=i=>{if(picked.includes(i))return;picked.push(i);cells[i].style.background='#fecdb9';if(picked.length===2)done()};
       phase(3800,done)
     })
   }
  }else if(k===10){
   let green=false;
   const light=()=>{bg();circle(g,300,198,118,green?'#227a59':'#b83b2f','#fffdf6',9);textAt(g,green?'跑':'等',300,195,76,'#fff')};
   const fire=()=>{send('go',0)};
   light();tools.innerHTML=gbutton('go','起跑','primary');cv.onpointerdown=fire;tools.firstChild.onpointerdown=fire;
   set=()=>green?end(100,'起跑用时 '+Math.round(elapsed())+' 毫秒。'):end(0,'抢跑了！灯还是红的。');
   duration=1100+Math.floor(Math.random()*2100);
   clock.parentElement.style.visibility='hidden';
   timeout=()=>{green=true;light();phase(1250,()=>end(0,'绿灯已经过去了。'))}
  }else if(k===11){
   goal('默数三秒，再按停。');
    bg();textAt(g,'开始',300,200,64);
    clock.parentElement.style.visibility='hidden';
    tools.innerHTML=gbutton('go','停','primary');cv.onpointerdown=()=>{send('go',0)};
    set=()=>{const ms=elapsed();end(Glance.watchScore(detail.error=Math.round(Math.abs(ms-3000))),'你数了 '+(ms/1000).toFixed(2)+' 秒，差 '+(Math.abs(ms-3000)/1000).toFixed(2)+' 秒。')};
    let gone=false;return phase(5400,()=>end(0,'时间到，已经超过五秒。'),t=>{if(t>=450&&!gone){gone=true;bg();textAt(g,'···',300,203,64)}})
  }else if(k===12){
   const {inks,inkNames}=Glance,colors=shuffle(seq(9)).slice(0,4);
   let i=0,ok=0,time=0;
   function paint(){
     const col=colors[i],word=pick(seq(9).filter(x=>x!==col));
     bg();rect(g,184,78,232,244,22,'#fffefa');
     textAt(g,inkNames[word],300,192,126,inks[col]);
     goal('墨水是什么颜色？　'+(i+1)+' / 4');
     options(inkNames,3);click=v=>{
       if(v===col){ok++;time+=elapsed()}
       if(++i===4)end(ok*25,'认对 '+ok+' / 4 次。最后一笔是「'+inkNames[col]+'」。',time/Math.max(1,ok));
       else paint()
     };
     phase(2250,()=>click(-1))
   }
   return paint()
  }else if(k===13){
   const {directions}=Glance,path=Glance.path8(),answers=[];
   const keyNames=['左上','上','右上','左','右','左下','下','右下'];
   function arrow(i){
     return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 28V5M6 15L16 5L26 15" transform="rotate(${[-45,0,45,-90,90,-135,180,135][i]} 16 16)" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`
   }
   host.innerHTML=`<div class="sequence">${path.map((v,i)=>`<b aria-label="${keyNames[v]}">${arrow(v)}</b>`).join('')}</div>`;
   const row=[...host.querySelectorAll('b')];
   tools.innerHTML=`<div class="compass">${[0,1,2,3,-1,4,5,6,7].map(i=>i<0?'<output></output>':gbutton('tap:'+i,arrow(i),'','aria-label="'+keyNames[i]+'"')).join('')}</div>`;
   const progress=()=>{
     goal('从左往右，按箭头方向点下方按键。');
     row.forEach((b,j)=>b.className=j===answers.length?'here':j<answers.length?answers[j]===path[j]?'good':'bad':'');
     q('output').textContent=answers.length+' / 8'
   };
   progress();duration=5600;timeout=()=>end(100*answers.filter((v,j)=>v===path[j]).length/8,'点对 '+answers.filter((v,j)=>v===path[j]).length+' / 8 个方向。');
   click=i=>{answers.push(i);progress();if(answers.length===8)timeout()}
  }else if(k===14){
   const {star,frames,answer}=Glance.cupRoute(),reveal=700,interval=320;
   function cups(t,showStar=false){
     bg();const u=clamp((t-reveal)/interval,0,7),k=Math.min(6,Math.floor(u)),f=u-k;
     const actors=frames[k].map((id,i)=>{
       const dx=frames[k+1].indexOf(id)-i;
       return {x:60+120*(i+dx*(1-Math.cos(Math.PI*f))/2),y:200+Math.sign(dx)*82*Math.sin(f*Math.PI),id}
     });
     actors.sort((a,b)=>a.y-b.y).forEach(({x,y,id})=>{
       rect(g,x-40,y-47,80,87,14,'#1f6157');rect(g,x-48,y+31,96,15,6,'#194139');rect(g,x-31,y-34,6,31,3,'#589c88');
       if((t<reveal-65||showStar)&&id===star)textAt(g,'★',x,y-4,50,'#ffcd4e')
     });
   }
   duration=reveal+interval*7;update=cups;paintFinal=()=>cups(reveal+interval*7,true);
   timeout=()=>{
     goal('星星在哪？点一只杯子。');
     const pickCup=i=>end(i===answer?100:0,(i===answer?'找到了！':'星星在左起第 '+(answer+1)+' 杯。'));
     const keys=document.createElement('div');keys.className='cup-buttons';
     keys.innerHTML=seq(5,i=>gbutton('tap:'+i,'','','aria-label="左起第 '+(i+1)+' 杯"')).join('');
     host.append(keys);click=pickCup;phase(2600,()=>end(0,'星星在左起第 '+(answer+1)+' 杯。'))
   }
  }else if(k===15){
   const {initial,changes,total}=Glance.busRoute(),steps=[initial+' 人',...changes.map(x=>x>0?'＋'+x:'－'+Math.abs(x))];
   duration=6600;let old=-1;
   update=t=>{
     const j=t<1000?0:Math.min(7,1+Math.floor((t-1000)/800));if(old===j)return;old=j;
     bg();rect(g,60,54,480,263,36,'#ffe0a0');rect(g,84,76,432,171,24,'#fffdf6');
     for(const side of [145,455])circle(g,side,320,28,'#173e36');
     textAt(g,j?'第 '+j+' / 7 站':'出发',300,113,25);
     textAt(g,steps[j],300,190,78,changes[j-1]<0?'#bd4522':'#155a53');
     for(let jx=0;jx<7;jx++)circle(g,180+40*jx,288,9,jx<j?'#18584e':'#fffbef')
   };
   timeout=()=>{
     bg();textAt(g,'最后还剩几人？',300,196,39);goal('最后车上还剩几人？');
     tools.innerHTML=`<div class="between">${gbutton('tap:0','−')}<output class="score">— 人</output>${gbutton('tap:1','＋')}</div><input type="range" aria-label="车上人数" min="0" max="30" value="0">${gbutton('go','确定','primary','disabled')}`;
     const range=q('input');let guess=null;
     range.oninput=()=>{if(!actionForStep())return;guess=+range.value;q('output').textContent=guess+' 人';q('[data-act=go]').disabled=false};
     click=i=>{range.value=clamp(+range.value+(i?1:-1),0,30);range.oninput()};
     const math=initial+' '+steps.slice(1).join(' ')+' ＝ '+total;
     set=()=>{if(guess!==null)end(Glance.busScore(detail.error=Math.abs(total-guess)),'你猜 '+guess+' 人，实际 '+total+' 人。'+math)};
     paintFinal=()=>{bg();textAt(g,'到站',300,123,30);textAt(g,total+' 人',300,213,70)};
     phase(5000,()=>end(0,'时间到。'+math))
   }
  }else if(k===16){
   // 可缩放的图标，避免手机字体把不同图案渲染成同一个空格。
   const faces=[
    ['心','M16 27Q-1 15 5 8Q10 2 16 9Q22 2 27 8Q33 15 16 27Z'],
    ['星','M16 3L20 12L29 13L22 19L24 28L16 23L8 28L10 19L3 13L12 12Z'],
    ['月亮','M21 4A12 12 0 1 0 28 21Q11 23 21 4Z'],
    ['树','M16 3L6 16H10L4 24H28L22 16H26Z M14 24H18V29H14Z'],
    ['伞','M3 15A13 12 0 0 1 29 15L21 13L16 15L11 13Z M16 15V24Q16 30 10 25'],
    ['苹果','M16 11Q3 5 5 19Q8 31 16 26Q25 31 27 19Q30 5 16 11ZM16 8Q17 1 24 4Q22 9 16 8Z'],
    ['蝴蝶结','M15 16L4 7Q0 16 4 25L15 17H17L28 25Q32 16 28 7L17 16Z'],
    ['闪电','M19 2L5 19H15L13 30L27 12H17Z'],
    ['房子','M3 15L16 4L29 15H25V28H19V19H13V28H7V15Z'],
    ['王冠','M6 25L3 8L11 15L16 5L21 15L29 8L26 25Z'],
    ['鱼','M23 16Q14 1 3 16Q14 31 23 16L29 10V22Z'],
    ['小旗','M7 29V5L27 11L7 18Z'],
    ['四叶草','M16 14C1 8 14 -2 16 7C18 -2 31 8 16 14M16 18C1 24 14 34 16 25C18 34 31 24 16 18M14 16C8 1 -2 14 7 16C-2 18 8 31 14 16M18 16C24 1 34 14 25 16C34 18 24 31 18 16'],
    ['音符','M11 23V7L27 4V20A4 4 0 1 1 25 17V10L13 13V24A4 4 0 1 1 11 21Z'],
    ['云','M8 24A6 6 0 1 1 9 12A8 8 0 0 1 24 13A6 6 0 1 1 24 24Z'],
    ['钥匙','M16 16A8 8 0 1 0 11 19L12 29H17V26H21V21H16ZM12 8a3 3 0 1 0 .1 0Z'],
    ['锚','M16 10a4 4 0 1 0-.1 0ZM16 11V27M9 14H23M4 19Q16 36 28 19L23 20M4 19L9 20'],
    ['小船','M16 3V20H27ZM13 9V20H6ZM3 23H29L24 28H8Z'],
    ['杯子','M5 7H22V18Q21 25 14 25Q6 25 5 18ZM22 10H26Q32 15 22 18M4 28H25'],
    ['衣服','M11 5Q16 12 21 5L30 10L26 16L22 14V28H10V14L6 16L2 10Z'],
    ['花','M16 6V26M6 16H26M9 9L23 23M9 23L23 9 M16 10A6 6 0 1 0 16.1 10Z']
   ];
   const a=Glance.pairs25(),cells=grid(a.map(()=>''),5);
   const palette=['#b93435','#986012','#4135a0','#086343','#0a6894','#984583'];
   const face=i=>{
     const [word,d]=faces[a[i]],color=palette[a[i]%palette.length],cell=cells[i];
     cell.setAttribute('aria-label',word);
     cell.innerHTML=`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="${a[i]===16?'none':color}" stroke="${color}" fill-rule="evenodd" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`
   };
   const back=i=>{cells[i].innerHTML='<i aria-hidden="true"></i>';cells[i].setAttribute('aria-label','第 '+(i+1)+' 张')};
   host.firstChild.classList.add('memory25');a.forEach((_,i)=>face(i));
   let first=-1,found=0,miss=[],until=0;
   const hide=()=>{for(const x of miss)back(x);miss=[]};
   duration=3800;timeout=()=>{
     a.forEach((_,i)=>back(i));goal('找出相同的两张 · 0 / 4 对');
     paintFinal=()=>cells.forEach((c,i)=>{
       face(i);if(!c.disabled&&a.indexOf(a[i])!==a.lastIndexOf(a[i]))c.classList.add('unfound');
       else if(!c.disabled)c.classList.add('filler')
     });
     const done=()=>end(found*25,found===4?'四对齐了！':'找到 '+found+' / 4 对。黄色是漏掉的牌。');
     click=i=>{
       if(first===i||cells[i].disabled)return;
       hide();face(i);
       if(first<0){first=i;return}
       if(a[first]===a[i]){
        [first,i].forEach(j=>{cells[j].disabled=true;cells[j].classList.add('matched')});found++;
        goal('找出相同的两张 · '+found+' / 4 对')
       }else{miss=[first,i];until=elapsed()+440}
       first=-1;if(found===4)done()
     };
     phase(12500,done,t=>{if(miss.length&&t>=until)hide()})
   }
  }else if(k===17){
   let trial=0,right=0,speed=0;
   const targets=shuffle([1,2,3,4]);
   function ten(){
     const v=targets[trial],a=shuffle([v,10-v,...[1,2,3,4].filter(x=>x!==v).map(x=>pick([x,10-x])),5]);
     const cells=grid(a,3),chosen=[];goal('找两张加起来等于 10 的牌 · '+(trial+1)+' / 3');
     const palette=shuffle(['#b33a20','#1958ab','#1c7552','#8b3199','#8b570a','#c02f68']).slice(0,3);
     const colors=shuffle([...palette,...palette]);
     colors.forEach((ink,j)=>cells[j].style.color=ink);
     const done=()=>{
       if(chosen.length===2&&a[chosen[0]]+a[chosen[1]]===10){right++;speed+=elapsed()}
       if(++trial===3){cells.forEach((b,i)=>{if(a[i]===v||a[i]===10-v)b.style.background='#ffd376'});end(right*100/3,'找对 '+right+' / 3 组。最后一组是 '+v+' 和 '+(10-v)+'。',speed/Math.max(1,right))}
       else ten()
     };
     click=i=>{if(!chosen.includes(i)){chosen.push(i);cells[i].style.background='#ffd376';if(chosen.length===2)done()}};
     phase(2850,done)
   }
   return ten()
  }else if(k===18){
   const cells=grid(['1','2','3','4'],2),pattern=seq(5,()=>pick(seq(4)));let next=0,correct=0,prev=-2;
   duration=2800;update=t=>{
     const active=t%560<405&&t<duration?pattern[Math.floor(t/560)]:-1;
     if(prev===active)return;prev=active;
     cells.forEach((b,i)=>{b.style.background=active===i?'#ffb332':'';b.style.boxShadow=active===i?'inset 0 0 0 4px #673a10':''})
   };
   timeout=()=>{
     const done=()=>end(correct*20,'敲对 '+correct+' 次。顺序是 '+pattern.map(x=>x+1).join(' · ')+'。');
     goal('轮到你了 · 0 / 5');click=i=>{correct+=+(i===pattern[next++]);goal('轮到你了 · '+next+' / 5');if(next===5)done()};
     phase(4050,done)
   }
  }else if(k===19){
   const pieces=Glance.fabrics(),answer=pieces.findIndex(o=>o.size===102);
   let selected=-1;
   const render=done=>{
     const tiles=pieces.map(({size,angle},i)=>{
       const x=-size/2,good=done&&i===answer;
       const swatch=`<svg viewBox="-61 -61 122 122" aria-hidden="true"><g transform="rotate(${done?0:angle})">
        <rect x="${x}" y="-11" width="${size}" height="26" rx="4" fill="#09231d20"/>
        <rect x="${x}" y="-13" width="${size}" height="26" rx="3" fill="${good?'#116751':'#247c89'}"/>
        <path d="M${x+2} -8h${size-4}M${x+2} 8h${size-4}" stroke="#ccf0e7" stroke-width="1.8" stroke-dasharray="3 3"/>
        <path d="M${x+5} -13v26M${-x-5} -13v26" stroke="#143f413d" stroke-width="3"/></g></svg>`;
       return gbutton('tap:'+i,swatch,(good?'longest':done&&i===selected?'wrongbar':''),'aria-label="第 '+(i+1)+' 根布条"')
     });
     tiles.splice(4,0,'<b>'+(done?'已摆正':'最长？')+'</b>');
     host.innerHTML='<div class="cloth">'+tiles.join('')+'</div>'
   };
   render(false);paintFinal=()=>render(true);
   click=i=>{selected=i;end(i===answer?100:0,i===answer?'就是这根！':'布条已摆正，绿框里的是最长的。')};
   duration=4400;timeout=()=>end(0,'时间到。绿框里的是最长的。')
  }
  timer()
 }

  play(k);advance(0);
  return {advance,send,events,get result(){return result},apply(t,type,i){
    advance(t);if(!result){input(type,i);advance(t)}
  }};
}
