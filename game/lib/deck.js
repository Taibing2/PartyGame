const Deck=(()=>{
 const range=(v,max)=>Array.isArray(v)?v.slice(-max):[];
 function take(key,items,{id=x=>x,group=null,avoid=[],topics=[],force=null}={}){
   const ids=new Set(items.map(id)),blocked=new Set(avoid),asked=new Set(topics);
   const saved=recall('deck.'+key,null),old=key==='major'&&!saved?recall('voted',[]):[];
   const used=new Set(range(saved?.used??old,ids.size).filter(v=>ids.has(v)));
   const recent=range(saved?.recent,Math.max(1,Math.floor(ids.size*.36)));
   let avail=items.filter(x=>!blocked.has(id(x)));
   if(!avail.length)throw Error('题库中没有可用题目 '+key);
   let fresh=avail.filter(x=>!used.has(id(x)));
   if(!fresh.length){used.clear();fresh=avail}
   let selected=force!=null?avail.find(x=>id(x)===force):undefined;
   if(selected===undefined){
     if(group){
       const freq=new Map();
       for(const x of fresh){const g=group(x);freq.set(g,(freq.get(g)||0)+1)}
       const byTopic=fresh.filter(x=>!asked.has(group(x)));
       if(byTopic.length)fresh=byTopic;
       const most=Math.max(...fresh.map(x=>freq.get(group(x))));
       fresh=fresh.filter(x=>freq.get(group(x))===most)
     }
     const cool=fresh.filter(x=>!recent.includes(id(x)));
     selected=cool.length?pick(cool):fresh.reduce((a,b)=>recent.indexOf(id(a))<recent.indexOf(id(b))?a:b)
   }
   const token=id(selected);used.add(token);
   remember('deck.'+key,{used:[...used],recent:[...recent,token].slice(-Math.max(1,Math.floor(ids.size*.36)))});
   return selected
 }
 return {take}
})();


// 倒计时只用绝对截止时刻判断。渲染、休眠唤醒和提交都走相同的到期分支。
