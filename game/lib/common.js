const games={},seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),pick=a=>a[Math.floor(Math.random()*a.length)];
function shuffle(source){const a=source.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const classmates='小满 阿澈 糯米 小麦 乐乐 远山 小乔 阿洛 小鱼 莓子 七喜 大可 桃子 小林 豆包 阿辰 栗子 小野 阿布 西柚 椰子 小鹿 北北 飞鱼 春卷 果冻 小夏 南瓜 一一 圆圆 小树 芝麻'.split(' ');
const cleanName=v=>Array.from(String(v??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g,'').trim()).slice(0,8).join('');
let roster=[];
function namePlayers(n,nick){
 const me=cleanName(nick)||'我';
 roster=[me,...classmates.filter(s=>s!==me)].slice(0,n)
}
const label=i=>roster[i]||('同学'+(i+1));
const sum=a=>a.reduce((x,y)=>x+y,0),tally=(n,a)=>seq(n,i=>a.filter(v=>v===i).length);
const gbutton=(k,t,cls='',attrs='')=>`<button type="button" class="game-btn ${cls}" data-act="${k}" ${attrs}>${t}</button>`;
const opts=(a,current=0)=>a.map((s,i)=>`<option value="${i}" ${i===current?'selected':''}>${esc(s)}</option>`).join('');
const bar=(ratio,color='')=>`<div class="line"><i style="width:${clamp(100*ratio,0,100)}%;background-color:${color}"></i></div>`;
const circle=(g,x,y,r,c,b='',w=2)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);if(c){g.fillStyle=c;g.fill()}if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke()}};
const rect=(g,x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
const textAt=(g,s,x,y,size,color='#113e3a')=>{g.textBaseline='middle';g.textAlign='center';g.fillStyle=color;g.font='bold '+size+'px system-ui,sans-serif';g.fillText(s,x,y)};
function ctx(cv,W,H){if(cv.width!==W*2||cv.height!==H*2){cv.width=W*2;cv.height=H*2}const g=cv.getContext('2d');g.setTransform(2,0,0,2,0,0);g.lineCap=g.lineJoin='round';g.clearRect(0,0,W,H);return g}
function point(e,c,w,h){const b=c.getBoundingClientRect();return [clamp((e.clientX-b.left)*w/b.width,0,w),clamp((e.clientY-b.top)*h/b.height,0,h)]}
function drag(c,down,move,up=()=>{}){
 let id=null;
 c.onpointerdown=e=>{if(id!==null||e.button>0)return;e.preventDefault();id=e.pointerId;try{c.setPointerCapture(id)}catch{}down(e)};
 c.onpointermove=e=>{if(id===e.pointerId)move(e)};
 c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{if(e.pointerId!==id)return;id=null;up(e)};
 c.oncontextmenu=e=>e.preventDefault()
}
