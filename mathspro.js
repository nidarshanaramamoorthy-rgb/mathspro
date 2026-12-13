const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const fmt=v=>Number(v).toLocaleString('en-IN',{maximumFractionDigits:2});
const rs=v=>'₹'+fmt(v);
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const SAMPLE=()=>({prods:[{n:'Murukku (kg)',p:45,cur:40,dmin:35,dmax:75},{n:'Mixture (kg)',p:35,cur:40,dmin:35,dmax:75}],
 res:[{n:'Labour (hrs)',lim:240,use:[3,2]},{n:'Raw material (kg)',lim:110,use:[1.2,1]},{n:'Fryer time (hrs)',lim:120,use:[1,1.5]}]});
let S=SAMPLE(),LAST=null;

function simplex(c,A,b){
 const m=A.length,n=c.length,T=[];
 for(let i=0;i<m;i++)T.push([...A[i],...Array.from({length:m},(_,j)=>j===i?1:0),b[i]]);
 T.push([...c.map(v=>-v),...Array(m).fill(0),0]);
 const basis=Array.from({length:m},(_,i)=>n+i);
 for(let it=0;it<500;it++){
  let col=-1,mn=-1e-9;
  for(let j=0;j<n+m;j++)if(T[m][j]<mn){mn=T[m][j];col=j}
  if(col<0)break;
  let row=-1,best=Infinity;
  for(let i=0;i<m;i++)if(T[i][col]>1e-9){const r=T[i][n+m]/T[i][col];if(r<best-1e-12){best=r;row=i}}
  if(row<0)return{unbounded:true};
  const pv=T[row][col];T[row]=T[row].map(v=>v/pv);
  for(let i=0;i<=m;i++)if(i!==row){const f=T[i][col];if(f)T[i]=T[i].map((v,k)=>v-f*T[row][k])}
  basis[row]=col;
 }
 const x=Array(n).fill(0);
 basis.forEach((bv,i)=>{if(bv<n)x[bv]=T[i][n+m]});
 return{x,z:T[m][n+m],duals:T[m].slice(n,n+m)};
}

function build(){
 let h='<h2>Products</h2><div class="scroll"><table><thead><tr><th>Product</th><th>Profit/unit (₹)</th><th>Current plan</th><th>Demand min</th><th>Demand max</th><th></th></tr></thead><tbody>';
 S.prods.forEach((p,i)=>{h+=`<tr><td><input data-t="p" data-i="${i}" data-k="n" value="${esc(p.n)}"></td>`+
  ['p','cur','dmin','dmax'].map(k=>`<td><input type="number" step="any" data-t="p" data-i="${i}" data-k="${k}" value="${p[k]}"></td>`).join('')+
  `<td><button class="x" data-del="p" data-i="${i}" aria-label="Remove product">×</button></td></tr>`});
 h+='</tbody></table></div><div class="bar"><button id="addp">+ Add product</button></div>';
 h+='<h2 style="margin-top:22px">Resources</h2><p class="note" style="margin-top:-6px">Enter how much of each resource one unit of a product uses.</p><div class="scroll"><table><thead><tr><th>Resource</th><th>Limit</th>'+
  S.prods.map((p,j)=>`<th data-ph="${j}">Uses per ${esc(p.n)}</th>`).join('')+'<th></th></tr></thead><tbody>';
 S.res.forEach((r,i)=>{h+=`<tr><td><input data-t="r" data-i="${i}" data-k="n" value="${esc(r.n)}"></td><td><input type="number" step="any" data-t="r" data-i="${i}" data-k="lim" value="${r.lim}"></td>`+
  S.prods.map((_,j)=>`<td><input type="number" step="any" data-t="u" data-i="${i}" data-j="${j}" value="${r.use[j]??0}"></td>`).join('')+
  `<td><button class="x" data-del="r" data-i="${i}" aria-label="Remove resource">×</button></td></tr>`});
 h+='</tbody></table></div><div class="bar"><button id="addr">+ Add resource</button><button id="reset">Reset sample data</button></div>';
 $('inputs').innerHTML=h;compute();
}

$('inputs').addEventListener('input',e=>{
 const d=e.target.dataset;if(!d.t)return;const v=e.target.value,i=+d.i;
 if(d.t==='p'){S.prods[i][d.k]=v;if(d.k==='n')document.querySelectorAll(`[data-ph="${i}"]`).forEach(t=>t.textContent='Uses per '+v)}
 else if(d.t==='r')S.res[i][d.k]=v;
 else S.res[i].use[+d.j]=v;
 compute();
});
$('inputs').addEventListener('click',e=>{
 const t=e.target;
 if(t.dataset.del==='p'&&S.prods.length>1){const i=+t.dataset.i;S.prods.splice(i,1);S.res.forEach(r=>r.use.splice(i,1));build()}
 if(t.dataset.del==='r'&&S.res.length>1){S.res.splice(+t.dataset.i,1);build()}
 if(t.id==='addp'){S.prods.push({n:'Product '+(S.prods.length+1),p:20,cur:0,dmin:0,dmax:50});S.res.forEach(r=>r.use.push(1));build()}
 if(t.id==='addr'){S.res.push({n:'Resource '+(S.res.length+1),lim:100,use:S.prods.map(()=>1)});build()}
 if(t.id==='reset'){S=SAMPLE();$('mcout').innerHTML='';build()}
});

function model(){
 return{c:S.prods.map(p=>+p.p||0),A:S.res.map(r=>S.prods.map((_,j)=>+r.use[j]||0)),b:S.res.map(r=>+r.lim||0)};
}

function compute(){
 const{c,A,b}=model(),sol=simplex(c,A,b);
 if(sol.unbounded){LAST=null;$('hero').innerHTML='<p class="warn">The profit has no upper limit. Check that every product uses at least one resource.</p>';$('plan').innerHTML='';graph();return}
 const cur=S.prods.map(p=>+p.cur||0),curP=cur.reduce((s,q,i)=>s+q*c[i],0);
 const curOK=A.every((row,i)=>row.reduce((s,a,j)=>s+a*cur[j],0)<=b[i]+1e-6);
 const gain=curP>0?(sol.z-curP)/curP*100:null;
 LAST={sol,curP,c,A,b};
 $('hero').innerHTML=`<div><div class="note" style="margin:0 0 4px">Maximum profit</div><span class="big">${rs(sol.z)}</span></div>`+
  `<div><span class="from">${rs(curP)}</span><div class="gain">${gain===null?'Enter your current plan to compare':(gain>=0?'+':'')+fmt(gain)+'% vs current plan'}</div></div>`+
  (curOK?'':'<div class="warn" style="flex-basis:100%">Your current plan uses more than a resource limit, so it is not possible as entered.</div>');
 let h='<h2>Optimal production plan</h2><table><thead><tr><th>Product</th><th class="r">Current</th><th class="r">Optimal</th><th class="r">Change</th></tr></thead><tbody>';
 S.prods.forEach((p,j)=>{const d=sol.x[j]-cur[j];h+=`<tr><td>${esc(p.n)}</td><td class="r">${fmt(cur[j])}</td><td class="r"><b>${fmt(sol.x[j])}</b></td><td class="r">${d>=0?'+':''}${fmt(d)}</td></tr>`});
 h+='</tbody></table><h2 style="margin-top:20px">Resources and shadow prices</h2><table><thead><tr><th>Resource</th><th class="r">Used</th><th class="r">Limit</th><th class="r">Shadow price</th><th></th></tr></thead><tbody>';
 let top=-1,topV=1e-9;
 S.res.forEach((r,i)=>{const used=A[i].reduce((s,a,j)=>s+a*sol.x[j],0),sp=sol.duals[i],bind=sp>1e-9;if(sp>topV){topV=sp;top=i}
  h+=`<tr><td>${esc(r.n)}</td><td class="r">${fmt(used)}</td><td class="r">${fmt(b[i])}</td><td class="r">${rs(sp)}</td><td>${bind?'<span class="tag hot">bottleneck</span>':'<span class="tag">spare</span>'}</td></tr>`});
 h+='</tbody></table>';
 h+=top>=0?`<p class="note">Adding one unit of <b>${esc(S.res[top].n)}</b> raises maximum profit by about <b>${rs(topV)}</b>. That is the first resource worth buying more of. This holds for small changes only.</p>`:'';
 $('plan').innerHTML=h;graph();
}

const LC=['#2F7DD1','#D9961A','#B3402E','#7A56C2','#2A9D8F','#C2578A'];
function setup(cv,h){const dpr=window.devicePixelRatio||1,w=cv.clientWidth;cv.width=w*dpr;cv.height=h*dpr;const x=cv.getContext('2d');x.scale(dpr,dpr);return[x,w,h]}

function graph(){
 const box=$('gwrap');
 if(S.prods.length!==2||!LAST){box.hidden=true;return}
 box.hidden=false;
 const{sol,c,A,b}=LAST,lines=A.map((r,i)=>[r[0],r[1],b[i]]),all=[...lines,[1,0,0],[0,1,0]],pts=[];
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const[a1,b1,c1]=all[i],[a2,b2,c2]=all[j],det=a1*b2-a2*b1;if(Math.abs(det)<1e-9)continue;
  const x=(c1*b2-c2*b1)/det,y=(a1*c2-a2*c1)/det;
  if(x>=-1e-6&&y>=-1e-6&&lines.every(l=>l[0]*x+l[1]*y<=l[2]+1e-6))pts.push([Math.max(0,x),Math.max(0,y)]);
 }
 if(!pts.length)return;
 const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cy=pts.reduce((s,p)=>s+p[1],0)/pts.length;
 pts.sort((p,q)=>Math.atan2(p[1]-cy,p[0]-cx)-Math.atan2(q[1]-cy,q[0]-cx));
 const mx=Math.max(...pts.map(p=>p[0]),1)*1.25,my=Math.max(...pts.map(p=>p[1]),1)*1.25;
 const[x,W,H]=setup($('g'),340),L=48,R=14,T=12,B=36,pw=W-L-R,ph=H-T-B;
 const X=v=>L+v/mx*pw,Y=v=>T+ph-v/my*ph,ink=css('--ink'),mut=css('--muted'),line=css('--line'),acc=css('--accent');
 x.font='12px "Bricolage Grotesque",system-ui,sans-serif';x.lineWidth=1;
 x.strokeStyle=line;x.fillStyle=mut;
 for(let k=0;k<=4;k++){const gx=mx*k/4,gy=my*k/4;
  x.beginPath();x.moveTo(X(gx),T);x.lineTo(X(gx),T+ph);x.moveTo(L,Y(gy));x.lineTo(L+pw,Y(gy));x.stroke();
  x.textAlign='center';x.fillText(fmt(Math.round(gx)),X(gx),H-B+16);x.textAlign='right';x.fillText(fmt(Math.round(gy)),L-6,Y(gy)+4)}
 x.textAlign='center';x.fillStyle=ink;x.fillText(S.prods[0].n,L+pw/2,H-4);
 x.save();x.translate(12,T+ph/2);x.rotate(-Math.PI/2);x.fillText(S.prods[1].n,0,0);x.restore();
 x.save();x.beginPath();x.rect(L,T,pw,ph);x.clip();
 x.beginPath();pts.forEach((p,i)=>i?x.lineTo(X(p[0]),Y(p[1])):x.moveTo(X(p[0]),Y(p[1])));x.closePath();
 x.globalAlpha=.18;x.fillStyle=acc;x.fill();x.globalAlpha=1;
 const seg=(a,bb,cc)=>{x.beginPath();if(Math.abs(bb)>1e-9){x.moveTo(X(0),Y(cc/bb));x.lineTo(X(mx),Y((cc-a*mx)/bb))}else if(Math.abs(a)>1e-9){x.moveTo(X(cc/a),Y(0));x.lineTo(X(cc/a),Y(my))}x.stroke()};
 x.lineWidth=2;lines.forEach((l,i)=>{x.strokeStyle=LC[i%LC.length];seg(...l)});
 x.setLineDash([6,5]);x.strokeStyle=ink;x.lineWidth=1.5;seg(c[0],c[1],sol.z);x.setLineDash([]);
 x.restore();
 x.fillStyle=acc;x.beginPath();x.arc(X(sol.x[0]),Y(sol.x[1]),6,0,7);x.fill();
 x.fillStyle=ink;x.textAlign='left';
 const lx=X(sol.x[0])+10;x.fillText(`Optimal (${fmt(sol.x[0])}, ${fmt(sol.x[1])})`,Math.min(lx,W-150),Y(sol.x[1])-10);
 $('glegend').innerHTML=S.res.map((r,i)=>`<span><i style="background:${LC[i%LC.length]}"></i>${esc(r.n)}</span>`).join('')+`<span><i style="background:${acc};opacity:.4"></i>Feasible region</span><span>Dashed line: highest-profit line</span>`;
}

$('mcbtn').addEventListener('click',()=>{
 if(!LAST)return;
 const{c,A,b,curP}=LAST,n=c.length,N=1000,res=[];
 const caps=S.prods.map((_,j)=>S.prods.map((_,k)=>k===j?1:0));
 for(let t=0;t<N;t++){
  const d=S.prods.map(p=>{const lo=+p.dmin||0,hi=Math.max(lo,+p.dmax||0);return lo+Math.random()*(hi-lo)});
  const s=simplex(c,[...A,...caps],[...b,...d]);res.push(s.z||0);
 }
 res.sort((p,q)=>p-q);
 const mean=res.reduce((s,v)=>s+v,0)/N,sd=Math.sqrt(res.reduce((s,v)=>s+(v-mean)**2,0)/N),p5=res[Math.floor(N*.05)],p95=res[Math.floor(N*.95)],beat=res.filter(v=>v>=curP).length/N*100;
 $('mcout').innerHTML=`<div class="stats"><div><b>${rs(mean)}</b><span>Expected profit</span></div><div><b>${rs(sd)}</b><span>Std deviation (risk)</span></div><div><b>${rs(p5)}</b><span>Bad case (5th percentile)</span></div><div><b>${rs(p95)}</b><span>Good case (95th percentile)</span></div><div><b>${fmt(beat)}%</b><span>Runs at or above current profit</span></div></div><canvas id="h" style="height:200px;margin-top:12px"></canvas>`;
 const[x,W,H]=setup($('h'),200),bins=20,lo=res[0],hi=res[N-1]||lo+1,step=(hi-lo)/bins||1,cnt=Array(bins).fill(0);
 res.forEach(v=>cnt[Math.min(bins-1,Math.floor((v-lo)/step))]++);
 const mxc=Math.max(...cnt),bw=(W-20)/bins,acc=css('--accent');
 x.font='12px "Bricolage Grotesque",system-ui,sans-serif';
 cnt.forEach((k,i)=>{const h2=k/mxc*(H-40);x.fillStyle=acc;x.globalAlpha=.8;x.fillRect(10+i*bw+1,H-24-h2,bw-2,h2)});
 x.globalAlpha=1;x.fillStyle=css('--muted');x.textAlign='left';x.fillText(rs(lo),10,H-6);x.textAlign='right';x.fillText(rs(hi),W-10,H-6);x.textAlign='center';x.fillText('Profit across 1,000 runs',W/2,H-6);
 if(curP>=lo&&curP<=hi){const px=10+(curP-lo)/(hi-lo||1)*(W-20);x.strokeStyle=css('--gold');x.lineWidth=2;x.beginPath();x.moveTo(px,4);x.lineTo(px,H-24);x.stroke();x.fillStyle=css('--gold');x.textAlign=px>W-90?'right':'left';x.fillText('Current plan',px+(px>W-90?-6:6),16)}
});

let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(graph,120)});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{compute()});
build();
