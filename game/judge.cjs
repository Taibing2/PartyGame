'use strict';
const {startFlash}=require('./shared.cjs');
// 裁判不绘图。只提供顺序、显隐、按钮状态和画布接口，所有计分都在同一个快闪规则函数里执行。
const noop=()=>{};
function surface(){
  const paint=new Proxy({},{get:()=>noop});
  function node(){
    let children=[];
    const stub={style:{},classList:{add:noop,remove:noop,toggle:noop},setAttribute:noop};
    return { ...stub,firstChild:{...stub},parentElement:{style:{}},getContext:()=>paint,
      replaceChildren:noop,append:noop,querySelector:node,querySelectorAll:()=>children,
      set innerHTML(html){children=Array.from(html.matchAll(/<(button|b)\b/g),node)}
    }
  }
  const dom=new Map(),q=s=>{if(!dom.has(s))dom.set(s,node());return dom.get(s)};
  return {q,show:noop,document:{createElement:node}}
}
const count=[2,11,36,36,0,2,25,3,4,9,0,0,9,8,5,2,25,6,4,8];
function judge(cfg,events,elapsed){
  if(!Array.isArray(events)||events.length>320)return null;
  const game=startFlash({...cfg,...surface()});
  let last=0;
  for(const e of events){
    if(!Array.isArray(e)||e.length!==3)return null;
    const [t,type,i]=e,k=cfg.k;
    if(game.result||!Number.isInteger(t)||t<last||t>elapsed||!Number.isInteger(i)||i<0)return null;
    if(type==='tap'?i>=count[k]:type!=='go'||![0,1,3,4,10,11,15].includes(k)||i>(k===0?100:k===15?30:0))return null;
    game.apply(t,type,i);last=t
  }
  game.advance(elapsed);
  return game.result
}
module.exports={judge};
