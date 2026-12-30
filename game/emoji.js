// 服务器只下发已经开放的线索。有人抢中和更新提示时不重建输入框。
function emojiUI(){
 const icons=(items,layout='plain')=>{
   let rows=[[]];
   for(const x of items)x==='↵'?rows.push([]):rows.at(-1).push(x);
   if(layout==='sink')rows=[[items[1]], [items[0]]];
   if(layout==='roots')rows=[[items[3]],items.slice(0,3)];
   const width=Math.max(...rows.map(row=>row.reduce((a,x)=>a+(/^[0-9]+%?$/.test(x)?1.4:1),0)));
   return `<div class="emoji-strip" data-layout="${esc(layout)}" style="--icons:${width};--rows:${rows.length}">${rows.map(row=>`<div class="glyph-row">${row.map((x,j)=>`<span style="--delay:${j*42}ms"><i${/^[0-9]/.test(x)&&!x.includes('⃣')?' class="number"':''}>${esc(x)}</i></span>`).join('')}</div>`).join('')}</div>`
 };
 const turn=`第 ${r.round+1} / ${r.rounds} 题`;
 if(r.stage==='emojiReady'){
   show(`${stamp('马上开始 · '+r.rounds+' 题')}<h2>看表情，打字抢答</h2>
     <div class="puzzle-card">${icons(['🦆','🍐'])}<b>鸭 ＋ 梨 → 压力</b></div>
     <div class="prize-line"><span>第一 <b>3 分</b></span><span>第二 <b>2 分</b></span><span>其余 <b>1 分</b></span></div>
     <p>每题 18 秒，剩 10 秒有提示。有人猜中后最多再猜 <b>4 秒</b>，答错可以再试。</p>`);return
 }
 if(r.stage==='emoji'){
   const p=r.puzzle,phase=r.phase;
   show(`${stamp(turn)}
    <div class="puzzle-card"><b class="puzzle-label" id="puzzleLabel"></b>
     ${icons(p.icons,p.layout)}
     <p id="clue" aria-live="polite"></p></div>
    <div id="race" role="status"></div>
    <form id="riddleForm" class="code-entry">
      <input type="text" aria-label="抢答内容" placeholder="输入你的答案" maxlength="48" autocomplete="off" autocapitalize="off" enterkeyhint="send">
      <button class="game-btn primary" type="submit">抢答</button>
    </form>
    <div class="guess-tip" role="status" id="guessTip"></div>`);
   const form=q('#riddleForm'),box=form.querySelector('input'),sendBtn=form.querySelector('button'),ime=composing(box);
   const tip=q('#guessTip'),race=q('#race'),clue=q('#clue');
   let state='';
   form.addEventListener('pointerdown',e=>{if(e.target===sendBtn&&document.activeElement===box&&!ime())e.preventDefault()});
   form.onsubmit=e=>{
     e.preventDefault();if(ime()||sendBtn.disabled||r?.phase!==phase||r.gain||now()>=r.end)return;
     const word=box.value;
     if(!word.trim()){tip.textContent='写一个词，再抢答。';box.focus();return}
     sendBtn.disabled=true;
     send('guess',word,reply=>{
       if(r?.phase!==phase||r.gain)return;
       if(reply?.miss){
         if(!reply.retry)buzzOnce(9);
         if(box.value===word&&!ime()&&!reply.retry)box.value='';
         tip.textContent=reply.retry?'等半秒，再试一次。':'还没猜中，换个说法试试。';
         if(!reduced())form.animate?.([{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}],{duration:140})
       }
     }).finally(()=>{sendBtn.disabled=false})
   };
   box.addEventListener('input',()=>{if(!r?.gain)tip.textContent=''});
   refreshPart=()=>{
     const x=r.puzzle;
     const title=x.category?x.category+' · '+x.len+' 字'+(x.initial?' · 首字「'+x.initial+'」':''):'';
     if(q('#puzzleLabel').textContent!==title)q('#puzzleLabel').textContent=title;
     if(clue.textContent!==(x.hint||''))clue.textContent=x.hint||'';
     const ended=r.first!==null;
     race.className=ended?'chase':'';
     race.textContent=r.gain?['','猜中了！ ＋1 分','第二个猜中！ ＋2 分','第一个猜中！ ＋3 分'][r.gain]:
       ended?(r.solved===1?'有人抢先了，第二名还有 2 分':'已有 '+r.solved+' 人猜中，追上还能拿 1 分'):'率先猜中 ＋3 分';
     if(r.gain){
       if(!form.hidden){box.blur();form.hidden=true;buzzOnce([12,25,12])}
       tip.textContent='已有 '+r.solved+' 人答对，马上揭晓。'
     }else if(ended&&state!=='chase'){buzzOnce(14);state='chase'}
   };
   return
 }
 const last=r.logs.at(-1),end=r.stage==='result';
 const name=i=>i===r.me?'你':nick(i)+(r.people[i].bot?'（AI）':'');
 const first=x=>x.first===null?'这题没人猜中':name(x.first)+' ＋3'+(x.second>=0?'　'+name(x.second)+' ＋2':'')+' · '+x.solved+' 人答对';
 show(`${end?'<h2>答案揭晓</h2>':stamp(turn+' · 下一题')}
   <div class="puzzle-card answer-key">${icons(last.icons,last.layout)}<h2>${esc(last.answer)}</h2></div>
   <p class="winner-line">${first(last)}</p>
   <div class="score-card"><b>本题 ＋${last.gain} 分</b><span>累计 ${r.total[r.me]} 分</span></div>
   ${end?ranking()+'<h3>再看一眼</h3>'+r.logs.map((x,j)=>`<details class="emoji-log"><summary>${j+1}　${esc(x.icons.join('').replaceAll('↵',' / '))}　${esc(x.answer)}</summary>
    ${icons(x.icons,x.layout)}<small>${first(x)} · 我 ＋${x.gain}</small></details>`).join(''):''}`)
}
