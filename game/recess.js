// 同时选择，其他人的第二次决定只在揭晓时出现。
function counterUI(){
 const final=r.stage==='result';
 const choose=v=>{
   if(now()>=r.end)return;
   const phase=r.phase,code=r.code;
   r.choice=+v;light();
   send('choose',+v,ack=>{
     if(ack?.quiet&&r?.phase===phase&&r.code===code&&r.choice===ack.choice){r.choice=ack.choice;light()}
   })
 };
 const light=()=>{
   all('[data-act^="pickLine:"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===r.choice));
   const status=q('#receipt');
   if(status)status.textContent=r.choice<0?'选一个窗口':(r.stage==='requeue'&&r.choice===r.first?'留在原队 · ':'正在排 · ')+r.menu[r.choice]
 };
 const head=label=>stamp(label);
 const rank=()=>final?`<h3>本局排名</h3>${ranking()}`:'';

   if(['lineup','requeue'].includes(r.stage)){
     const first=r.stage==='lineup';
     show(`${head('第 '+(r.round+1)+' / 3 餐 · '+(first?'排队':'最后换队'))}
       <h2>${first?'今天想吃哪个？':'换一家，还是留下？'}</h2>
       <p class="counter-hint">${first?'高分菜通常份少。刚好分完每人再加 1 分，超员全队 0 分。':'看排队人数和份数，可留可换。满员 +1，挤爆 0 分。'}</p>
       <div class="meal-list">${r.menu.map((food,j)=>{
         const d=first?0:r.stock[j]-r.before[j];
         return btn('pickLine:'+j,`<i>${'ABCDE'[j]}</i><span>${food}<small>${first?'':r.before[j]+' 人排 '+r.stock[j]+' 份'}</small></span>
           <b class="${d<0?'crowded':''}">${r.values[j]} 分${first?'':`<small>${d>0?'空 '+d+' 份':d===0?'刚刚好':'多 '+(-d)+' 人'}</small>`}</b>`,'meal-choice')
       }).join('')}</div><p class="note" id="receipt" aria-live="polite"></p>`,{pickLine:choose});
     refreshPart=light;return
   }
   const x=r.logs.at(-1);
   const moved=x.moves.reduce((n,row,j)=>n+row.reduce((s,v,k)=>s+(j===k?0:v),0),0);
   show(`${final?'<h2>三餐结束</h2>':head('第 '+(r.round+1)+' 餐 · 下一餐倒计时')}
    <div class="score-card"><div><small>${x.mine<0?'没来得及排队':x.gain?x.menu[x.mine]+(x.gain>x.values[x.mine]?' · 满员 +1':''):'这餐只有汤了'}</small>
    <strong>＋${x.gain} 分</strong></div><div>累计 <b>${r.total[r.me]}</b> 分</div></div>
    <div class="queue-board" aria-label="换队前后">${x.menu.map((food,i)=>`<div class="queue-out ${x.after[i]>x.stock[i]?'soup':''}"><b>${food}</b><span>${x.before[i]} → ${x.after[i]} / ${x.stock[i]} 份</span><strong>${!x.after[i]?'空桌':x.after[i]>x.stock[i]?'喝汤':(x.after[i]===x.stock[i]?'满 ':'')+'+'+x.payouts[i]}</strong></div>`).join('')}
     <div id="queueDots" aria-hidden="true"></div></div>
    <p class="counter-hint">${moved} 人换了队，${x.fed} / ${r.people.length} 人吃上饭。</p>${rank()}
    ${final?`<details><summary>我的三餐</summary>${r.logs.map((row,i)=>`<p>第 ${i+1} 餐　${row.menu[row.mine]||'没排队'} · ＋${row.gain} 分</p>`).join('')}</details>`:''}`);
   // 圆点按流向移动，不带姓名。高度固定，人数变化不会把按钮顶走。
   const dots=q('#queueDots'),start=Array(5).fill(0),end=Array(5).fill(0);
   const pos=(i,j)=>{const cols=Math.min(15,Math.max(1,x.before[i],x.after[i]));return [7+(j%cols)*5.9,33+Math.floor(j/cols)*9+i*55]};
   for(const [i,row] of x.moves.entries())for(const [j,n] of row.entries())for(let h=0;h<n;h++){
     const [a,b]=pos(i,start[i]++),[c,d]=pos(j,end[j]++),dot=document.createElement('i');
     dot.style.cssText=`left:${c}%;top:${d}px;background:${['#db6139','#418777','#4e6bab','#995495','#a58525'][i]}`;dots.append(dot);
     if(!reduced()&&i!==j)dot.animate?.([{left:a+'%',top:b+'px'},{left:c+'%',top:d+'px'}],{duration:650,delay:140+h*22,fill:'backwards',easing:'ease-in-out'})
   }
   // 第一轮没来得及选择、换队时才加入的人，从窗口边缘出现。
   x.after.forEach((count,i)=>{
     for(let k=end[i];k<count;k++){
       const [a,b]=pos(i,k),dot=document.createElement('i');
       dot.style.cssText=`left:${a}%;top:${b}px;background:#667e80`;dots.append(dot);
       if(!reduced())dot.animate?.([{opacity:0},{opacity:1}],{duration:340,delay:540,fill:'backwards'})
     }
   });
}
