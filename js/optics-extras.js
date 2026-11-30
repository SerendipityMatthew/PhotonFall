/* 通用工具、衍射、像差、传感器前的玻璃、相位对焦、防抖 */
/* ---------- 扩展：通用工具 ---------- */
const PANIM={}, cx2=id=>{const c=$(id);return c.classList.contains('pc')&&!('raw' in c.dataset)?hiDPI(c):c.getContext('2d');};
const gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=Math.random();return (u-3)*Math.SQRT2;};   // ponytail: 6 个均匀数近似正态
const FONT='11px ui-monospace,Menlo,monospace';

/* ---------- 衍射：艾里斑 vs 像素 ---------- */
function J1(x){const ax=Math.abs(x);if(ax<8){const y=x*x;return x*(72362614232.0+y*(-7895059235.0+y*(242396853.1+y*(-2972611.439+y*(15704.48260+y*(-30.16036606))))))/(144725228442.0+y*(2300535178.0+y*(18583304.74+y*(99447.43394+y*(376.9991397+y)))));}
  const z=8/ax,y=z*z,xx=ax-2.356194491,b1=1+y*(.183105e-2+y*(-.3516396496e-4+y*(.2457520174e-5+y*-.240337019e-6))),b2=.04687499995+y*(-.2002690873e-3+y*(.8449199096e-5+y*(-.88228987e-6+y*.105787412e-6)));
  const a=Math.sqrt(.636619772/ax)*(Math.cos(xx)*b1-z*Math.sin(xx)*b2);return x<0?-a:a;}
function drawAiry(){const c=cx2('airy'),Wc=320,Hc=170,N=st.N,lam=.55,pit=3.76,s=Wc/64,id=c.createImageData(Wc,Hc);
  const PR=0xf7,PG=0xf3,PB=0xea; // PAL.paper blended with amber photon colour
  for(let y=0;y<Hc;y++)for(let x=0;x<Wc;x++){const r=Math.hypot(x-Wc/2,y-Hc/2)/s,u=Math.PI*r/(lam*N)+1e-6,v=Math.sqrt((2*J1(u)/u)**2),o=(y*Wc+x)*4;id.data[o]=PR+Math.round((255-PR)*v);id.data[o+1]=PG+Math.round((196-PG)*v);id.data[o+2]=PB+Math.round((92-PB)*v);id.data[o+3]=255;}
  c.putImageData(id,0,0);c.strokeStyle=PAL.grid;c.lineWidth=1;const g=pit*s;
  for(let x=(Wc/2-g/2)%g;x<Wc;x+=g){c.beginPath();c.moveTo(x,0);c.lineTo(x,Hc);c.stroke();}for(let y=(Hc/2-g/2)%g;y<Hc;y+=g){c.beginPath();c.moveTo(0,y);c.lineTo(Wc,y);c.stroke();}
  const d=2.44*lam*N;c.strokeStyle=PAL.cyan;c.beginPath();c.arc(Wc/2,Hc/2,d/2*s,0,7);c.stroke();
  c.fillStyle=PAL.paper;c.fillRect(0,0,Wc,20);c.fillRect(0,Hc-18,Wc,18);c.font=FONT;c.fillStyle=PAL.ink;c.fillText(`f/${N}　艾里斑直径 ${d.toFixed(1)} µm ≈ ${(d/pit).toFixed(1)} 个像素`,8,14);
  c.fillStyle=PAL.dim;c.fillText('网格 = 3.76 µm 像素　视野宽 64 µm　绿光 550 nm',8,Hc-5);
  drawMtf();}

/* ---------- MTF 模拟器：衍射 × 像素 ---------- */
function drawMtf(){const c=cx2('mtf'),W=320,H=170,N=st.N,lam=550e-6,p=3.76e-3,nuMax=300,nuAb=200;   // mm, mm, cy/mm; nuAb = 典型镜头像差滚降频率（示意）
  const nuC=1/(lam*N), nuNy=1/(2*p);
  c.fillStyle=PAL.paper;c.fillRect(0,0,W,H);
  c.strokeStyle=PAL.grid;c.lineWidth=1;                                                      // 栅格：横 5 条、纵 6 条
  for(let i=1;i<6;i++){const x=i*W/6;c.beginPath();c.moveTo(x,20);c.lineTo(x,H-18);c.stroke();}
  for(let i=1;i<=5;i++){const y=20+i*(H-38)/5;c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
  const px=nu=>(nu/nuMax)*W, py=m=>H-18-m*(H-38);
  const diff=nu=>{const r=nu/nuC;if(r>=1)return 0;return (2/Math.PI)*(Math.acos(r)-r*Math.sqrt(1-r*r));};
  const pix=nu=>{if(nu<1e-6)return 1;const x=Math.PI*nu*p;return Math.abs(Math.sin(x)/x);};
  const lens=nu=>Math.exp(-(nu/nuAb)*(nu/nuAb));                                                 // 高斯近似：镜头像差把中高频压低（示意）
  const plot=(col,fn,w)=>{c.strokeStyle=col;c.lineWidth=w||2;c.beginPath();for(let i=0;i<=W;i++){const nu=(i/W)*nuMax;c.lineTo(px(nu),py(fn(nu)));}c.stroke();};
  c.strokeStyle=PAL.dim;c.setLineDash([3,3]);c.beginPath();c.moveTo(px(nuNy),20);c.lineTo(px(nuNy),H-18);c.stroke();   // Nyquist
  c.beginPath();c.moveTo(0,py(.5));c.lineTo(W,py(.5));c.stroke();c.setLineDash([]);                                     // MTF 0.5
  plot(PAL.b,diff);                                      // 衍射
  plot(PAL.amber,lens);                                  // 镜头像差
  plot('#b48cff',pix);                                   // 像素
  plot(PAL.g,nu=>diff(nu)*lens(nu)*pix(nu),3);           // 综合（粗线）：衍射 × 镜头像差 × 像素
  c.fillStyle=PAL.paper;c.fillRect(0,0,W,20);c.fillRect(0,H-16,W,16);
  c.font=FONT;c.fillStyle=PAL.ink;c.fillText(`f/${N}　衍射截止 ${nuC.toFixed(0)} cy/mm　Nyquist ${nuNy.toFixed(0)} cy/mm (3.76 µm)`,8,14);
  c.fillStyle=PAL.dim;c.fillText(`蓝=衍射　橙=镜头像差(示意 ν_ab=${nuAb})　紫=像素　绿=三项相乘`,8,H-4);}

/* ---------- 像差：畸变、横向色差、暗角（夸张显示） ---------- */
function applyAb(){const id=vg.getImageData(0,0,W,HH),s=id.data,o=vg.createImageData(W,HH),d=o.data,k=-.14+.24*(st.f-50)/100,ca=.014,R=Math.hypot(W/2,HH/2),vig=Math.min(.75,.7*(2/st.N)**2);
  for(let y=0;y<HH;y++)for(let x=0;x<W;x++){const u=(x-W/2)/R,v=(y-HH/2)/R,r2=u*u+v*v,sd=1-k*r2,fall=1-vig*r2,i=(y*W+x)*4;
    for(let c=0;c<3;c++){const m=sd*(c===0?1+ca:c===2?1-ca:1),sx=Math.round(W/2+u*m*R),sy=Math.round(HH/2+v*m*R);d[i+c]=sx<0||sy<0||sx>=W||sy>=HH?0:s[(sy*W+sx)*4+c]*fall;}d[i+3]=255;}
  vg.putImageData(o,0,0);}
$('abon').onchange=()=>{st.ab=!!STEPS[step].ab&&$('abon').checked;};
$('bron').onchange=()=>{st.br=(STEPS[step].pn||[]).includes('breathwrap')&&$('bron').checked;rebuild();};
/* 画幅：取景器按全画幅 36×24 画，小画幅只拍到中间一块；读数按当前焦距、光圈换算 */
const FMTS=[['全画幅','Full frame',36,24],['APS-C','APS-C',23.5,15.6],['M43','Micro Four Thirds',17.3,13],['1 英寸','1-inch',13.2,8.8],['手机主摄 1/1.3"','Phone main 1/1.3"',9.8,7.4]];
let fmtI=1;
document.querySelectorAll('[data-fmt]').forEach(b=>b.onclick=()=>{fmtI=+b.dataset.fmt;document.querySelectorAll('[data-fmt]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
function applyFmt(){const [zh,enName,w,h]=FMTS[fmtI],k=Math.hypot(36,24)/Math.hypot(w,h),f=st.f,N=st.N,en=typeof getLang==='function'&&getLang()==='en';   // 裁切系数 = 对角线之比
  if(fmtI){const rw=w/36*W,rh=h/24*HH,x0=(W-rw)/2,y0=(HH-rh)/2;
    vg.fillStyle='rgba(0,0,0,.5)';vg.fillRect(0,0,W,y0);vg.fillRect(0,y0+rh,W,HH-y0-rh);vg.fillRect(0,y0,x0,rh);vg.fillRect(x0+rw,y0,W-x0-rw,rh);
    vg.strokeStyle='#ffd166';vg.lineWidth=1.5;vg.setLineDash([5,4]);vg.strokeRect(x0,y0,rw,rh);vg.setLineDash([]);
    vg.font='11px system-ui, sans-serif';vg.fillStyle='#ffd166';vg.fillText(en?enName:zh,x0,y0-5);}
  const o=$('fmto'),r1=v=>v.toFixed(v<10?1:0),s=!fmtI?(en?`Full frame (36 × 24 mm) is the reference. Pick a smaller format to see what the same lens captures on it.`:`全画幅（36 × 24 mm）是基准。点小一点的画幅，看同一支镜头装上去拍到多少。`)
   :en?`${enName}: crop factor ${k.toFixed(2)}. The same lens only sees the framed area, like ${r1(f*k)}mm on full frame. To match this ${r1(f)}mm f/${N} shot's view and depth of field you need ${r1(f/k)}mm f/${r1(N/k)}. Same f-number, shutter and ISO give the same brightness, but ${(k*k).toFixed(1)}× less total light, so about ${k.toFixed(1)}× more visible noise.`
   :`${zh}：裁切系数 ${k.toFixed(2)}。同一支镜头装上去只拍到框里那块，视角相当于全画幅 ${r1(f*k)}mm。要拍出现在这张（${r1(f)}mm f/${N}）的视角和景深，要用 ${r1(f/k)}mm f/${r1(N/k)}。光圈、快门、ISO 一样时画面一样亮，但总光量少 ${(k*k).toFixed(1)} 倍，噪声看起来约多 ${k.toFixed(1)} 倍。`;
  if(o.textContent!==s)o.textContent=s;}
/* 微距：景深 ≈ 2·N·c·(1+m)/m²（c = 0.03 mm），有效光圈 Ne = N·(1+m)（光瞳放大率按 1），艾里斑直径 = 2.44·λ·Ne（λ = 0.55 µm）对比 3.76 µm 像素 */
const MACRO_NS=[2.8,4,5.6,8,11,16,22];
function drawMacro(){const c=cx2('macro'),W=320,H=200,m=+$('mm').value,N=MACRO_NS[+$('mN').value],en=typeof getLang==='function'&&getLang()==='en';
  const dof=n=>2*n*.03*(1+m)/(m*m), airy=n=>2.44*.55*n*(1+m), nMin=2.8,nMax=22, yMin=Math.log10(.05),yMax=Math.log10(50);
  const px=n=>36+(Math.log(n/nMin)/Math.log(nMax/nMin))*(W-50), py=d=>H-26-(Math.log10(Math.min(50,Math.max(.05,d)))-yMin)/(yMax-yMin)*(H-40);
  c.fillStyle=PAL.paper;c.fillRect(0,0,W,H);
  const nd=7.5/(2.44*.55*(1+m));   // 艾里斑超过 2 个像素（7.5 µm）时的标称光圈
  if(nd<nMax){c.fillStyle='#ece4d4';c.fillRect(px(Math.max(nMin,nd)),14,W-14-px(Math.max(nMin,nd)),H-40);c.fillStyle=PAL.dim;c.font=FONT;const t=en?`diffraction softens from f/${Math.max(nMin,nd).toFixed(1)}`:`f/${Math.max(nMin,nd).toFixed(1)} 起衍射开始变软`;c.fillText(t,Math.min(px(Math.max(nMin,nd))+4,W-14-c.measureText(t).width),26);}
  c.strokeStyle=PAL.grid;c.lineWidth=1;c.font=FONT;c.fillStyle=PAL.dim;
  [.1,1,10].forEach(d=>{c.beginPath();c.moveTo(36,py(d));c.lineTo(W-14,py(d));c.stroke();c.fillText(d<1?d.toFixed(1):String(d),4,py(d)+4);});
  MACRO_NS.forEach(n=>c.fillText('f/'+n,px(n)-10,H-10));
  c.strokeStyle=PAL.accent;c.lineWidth=2;c.beginPath();for(let i=0;i<=60;i++){const n=nMin*(nMax/nMin)**(i/60);i?c.lineTo(px(n),py(dof(n))):c.moveTo(px(n),py(dof(n)));}c.stroke();
  c.fillStyle=PAL.accent;c.beginPath();c.arc(px(N),py(dof(N)),4,0,7);c.fill();
  c.fillStyle=PAL.ink;c.fillText(en?'depth of field (mm, log)':'景深（mm，对数轴）',40,12);
  $('mmo').textContent=`${m.toFixed(2)}× (1:${(1/m).toFixed(m<1?1:2)})`;$('mNo').textContent='f/'+N;
  const Ne=N*(1+m),loss=2*Math.log2(1+m),d=dof(N),a=airy(N),r1=v=>v<1?v.toFixed(2):v.toFixed(1);
  $('macroo').textContent=en?`Effective aperture f/${Ne.toFixed(1)}, ${loss.toFixed(1)} stops of light lost. Total depth of field ${r1(d)} mm. Airy disk ${a.toFixed(1)} µm, about ${(a/3.76).toFixed(1)} pixels.`
    :`有效光圈 f/${Ne.toFixed(1)}，比标称少 ${loss.toFixed(1)} 档光。总景深 ${r1(d)} mm。艾里斑直径 ${a.toFixed(1)} µm，约 ${(a/3.76).toFixed(1)} 个像素。`;}
$('mm').oninput=$('mN').oninput=drawMacro;
drawMacro();
/* 厂家格式的 MTF 图（示意模型）：MTF = 衍射 MTF(ν, N) × exp(−2π²σ²ν²)，像差弥散 σ 随光圈按 (1.4/N)² 变小、随像高变大，子午方向再大一些（像散） */
const MTFR_NS=[1.4,2,2.8,4,5.6,11,16];
const mtfRead=(nu,N,h,mer)=>{const x=nu*.00055*N,d=x>=1?0:2/Math.PI*(Math.acos(x)-x*Math.sqrt(1-x*x)),r=h/21.6,s=.003*(1.4/N)**2*(1+1.5*r*r)*(mer?1+.5*r*r:1);return d*Math.exp(-2*Math.PI**2*s*s*nu*nu);};
function drawMtfRead(){const c=cx2('mtfr'),W=320,H=210,N=MTFR_NS[+$('mrN').value],en=typeof getLang==='function'&&getLang()==='en';
  const px=h=>36+h/21.6*(W-52), py=m=>H-28-m*(H-46);
  c.fillStyle=PAL.paper;c.fillRect(0,0,W,H);c.font=FONT;c.strokeStyle=PAL.grid;c.lineWidth=1;c.fillStyle=PAL.dim;
  [0,.2,.4,.6,.8,1].forEach(m=>{c.beginPath();c.moveTo(36,py(m));c.lineTo(W-16,py(m));c.stroke();c.fillText(m.toFixed(1),8,py(m)+4);});
  [0,5,10,15,20].forEach(h=>c.fillText(h+'',px(h)-4,H-12));
  c.fillStyle=PAL.ink;c.fillText(en?'MTF vs image height (mm from center)':'MTF ↑　像高（离中心 mm）→',40,12);
  [[10,'#2a5bd7'],[30,PAL.accent]].forEach(([nu,col])=>[0,1].forEach(mer=>{c.strokeStyle=col;c.lineWidth=nu===10?2.5:1.6;c.setLineDash(mer?[5,4]:[]);c.beginPath();
    for(let i=0;i<=60;i++){const h=21.6*i/60,y=py(mtfRead(nu,N,h,mer));i?c.lineTo(px(h),y):c.moveTo(px(h),y);}c.stroke();}));
  c.setLineDash([]);c.fillStyle='#2a5bd7';c.fillText(en?'10 lp/mm (contrast)':'10 lp/mm（反差）',40,py(.24));c.fillStyle=PAL.accent;c.fillText(en?'30 lp/mm (sharpness)':'30 lp/mm（锐度）',40,py(.14));   // 左下角曲线不经过
  c.fillStyle=PAL.dim;c.fillText(en?'solid = sagittal, dashed = meridional':'实线 = 弧矢　虚线 = 子午',40,py(.04));
  $('mrNo').textContent='f/'+N;
  const f=v=>v.toFixed(2),c30=mtfRead(30,N,0,0),eS=mtfRead(30,N,21.6,0),eM=mtfRead(30,N,21.6,1);
  $('mtfro').textContent=en?`f/${N}: 30 lp/mm is ${f(c30)} at the center and ${f(eS)} (sagittal) / ${f(eM)} (meridional) in the corner. Illustrative model, not a specific lens.`
    :`f/${N}：30 lp/mm 中心 ${f(c30)}，角落弧矢 ${f(eS)}、子午 ${f(eM)}。示意模型，不对应某支具体镜头。`;}
$('mrN').oninput=drawMtfRead;
drawMtfRead();
/* 对焦呼吸读数：对焦处像距 v = f·s/(s−f)，视角约按 f/v 缩小 */
function breathText(){const f=st.f,v=img(f,st.s),en=typeof getLang==='function'&&getLang()==='en',k=((1-f/v)*100).toFixed(1);
  return en?`Focused at ${st.s.toFixed(2)} m: image distance ${v.toFixed(1)} mm, view ${k}% narrower than at infinity`:`对焦 ${st.s.toFixed(2)} m：像距 ${v.toFixed(1)} mm，视角比对无限远窄 ${k}%`;}

/* ---------- 取景器辅助：峰值对焦、斑马纹、直方图（都按取景器里最终的像素算） ---------- */
const AID={h:$('aidhist'),z:$('aidzebra'),p:$('aidpeak')}, aidBins=new Uint32Array(64), aidL=new Uint8Array(W*HH), PEAK=70, ZEBRA=245;
function applyAids(t){
  if(!AID.h.checked&&!AID.z.checked&&!AID.p.checked)return;
  const id=vg.getImageData(0,0,W,HH),d=id.data,L=aidL,n=W*HH;
  for(let i=0;i<n;i++)L[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;   // 亮度（Rec.601 权重）
  if(AID.p.checked)for(let y=1;y<HH-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;
    if(Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+W]-L[i-W])>PEAK){d[i*4]=255;d[i*4+1]=40;d[i*4+2]=40;}}   // 亮度梯度大 = 锐利的边缘，合焦处最多
  if(AID.z.checked){const ph=t*12|0;for(let i=0;i<n;i++)if(L[i]>=ZEBRA&&((i%W+(i/W|0)+ph)>>2&1))d[i*4]=d[i*4+1]=d[i*4+2]=25;}   // 快削顶的地方画会动的斜纹
  vg.putImageData(id,0,0);
  if(!AID.h.checked)return;
  aidBins.fill(0);for(let i=0;i<n;i++)aidBins[L[i]>>2]++;
  const bw=96,bh=40,x0=W-bw-8,y0=HH-bh-8,m=Math.max(1,...aidBins.subarray(1,63));   // 两端不参与归一，削顶的尖峰不会把中间压扁
  vg.fillStyle='rgba(0,0,0,.55)';vg.fillRect(x0-2,y0-2,bw+4,bh+4);vg.fillStyle='rgba(255,255,255,.85)';
  for(let k=0;k<64;k++){const h=Math.min(bh,aidBins[k]/m*bh);vg.fillRect(x0+k*1.5,y0+bh-h,1.5,h);}
  if(aidBins[63]>n*.005){vg.fillStyle='#ff5a5a';vg.fillRect(x0+bw-2,y0-2,4,bh+4);}   // 最右一格堆了 0.5% 以上：高光削顶
  if(aidBins[0]>n*.005){vg.fillStyle='#5aa0ff';vg.fillRect(x0-2,y0-2,4,bh+4);}}       // 最左一格：暗部死黑

/* ---------- 传感器前的几片玻璃 + 摩尔纹对比 ---------- */
const glassL=new THREE.Group();glassL.visible=false;macro.add(glassL);
[[-.13,0x7fd8ff,.45,'红外截止滤光片'],[-.105,0xffffff,.3,'光学低通滤镜（两片）'],[-.088,0xffffff,.3,null],[-.045,0xdfe8f5,.25,'保护玻璃']].forEach(([x,c,o,n],i)=>{
  add(macro,new THREE.BoxGeometry(.012,1.1,1.6),std(c,{transparent:true,opacity:o,depthWrite:false}),x,0,0);if(n)label(glassL,n,V(x,.62+i*.14,-.9));});
label(glassL,'快门',V(-.16,1.35,.9));label(glassL,'像素阵列',V(0,-.6,.9));
{const Wm=120,Hm=80,z=(x,y)=>.5+.5*Math.cos(Math.PI*((x-Wm/2)**2+(y-Hm/2)**2)/55),ch=(x,y)=>y%2?(x%2?2:1):(x%2?1:0);
 const samp=(x,y,lp)=>{let a=0,n=0;for(let i=0;i<4;i++)for(let j=0;j<4;j++){const px=x+(i+.5)/4,py=y+(j+.5)/4;
   if(lp){a+=z(px-.5,py-.5)+z(px+.5,py-.5)+z(px-.5,py+.5)+z(px+.5,py+.5);n+=4;}else{a+=z(px,py);n++;}}return a/n;};
 [0,1].forEach(m=>{const raw=new Float32Array(Wm*Hm);for(let y=0;y<Hm;y++)for(let x=0;x<Wm;x++)raw[y*Wm+x]=samp(x,y,m);
   const c=cx2(m?'mo2':'mo1'),id=c.createImageData(Wm,Hm);
   for(let y=0;y<Hm;y++)for(let x=0;x<Wm;x++){const s=[0,0,0],n=[0,0,0];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=Wm||Y>=Hm)continue;const k=ch(X,Y);s[k]+=raw[Y*Wm+X];n[k]++;}
     const o=(y*Wm+x)*4;for(let k=0;k<3;k++)id.data[o+k]=255*s[k]/n[k];id.data[o+3]=255;}
   c.putImageData(id,0,0);});}

/* ---------- 相位对焦：一个微透镜下两个 PD ---------- */
const pdaf=new THREE.Group();pdaf.visible=false;scene.add(pdaf);
{const l=new THREE.DirectionalLight(0xffffff,.9);l.position.set(3,8,6);pdaf.add(l);
 [[0,0xffa94d,'镜头出瞳 · 左半边'],[1,0xb48cff,'镜头出瞳 · 右半边']].forEach(([k,c,n])=>{const m=new THREE.Mesh(new THREE.CircleGeometry(1.8,40,k?-Math.PI/2:Math.PI/2,Math.PI),basic(c,{transparent:true,opacity:.45,side:THREE.DoubleSide}));
   m.rotation.x=-Math.PI/2;m.position.y=6.5;pdaf.add(m);label(pdaf,n,V(k?1.2:-1.2,7,0));});
 const ml=add(pdaf,new THREE.SphereGeometry(1.3,32,14,0,Math.PI*2,0,Math.PI/2),new THREE.MeshPhongMaterial({color:0xcfe6ff,transparent:true,opacity:.28,shininess:100,depthWrite:false}),0,2.15,0);ml.scale.y=.45;
 add(pdaf,new THREE.BoxGeometry(2.7,.12,1.8),std(BAY[1],{transparent:true,opacity:.55,depthWrite:false}),0,2.06,0);
 [-.66,.66].forEach(x=>add(pdaf,new THREE.BoxGeometry(1.2,.7,1.5),std(0x3b82f6),x,1.45,0));add(pdaf,new THREE.BoxGeometry(2.8,.5,1.9),std(0x353a48),0,.85,0);
 label(pdaf,'一个微透镜',V(-2.1,2.5,0));label(pdaf,'左 PD',V(-.66,1.45,.95));label(pdaf,'右 PD',V(.66,1.45,.95));}
const PDR=[-1.5,-1,-.5,.5,1,1.5].map(x=>({pts:[V(x,6.5,0),V(x*.25,2.5,0),V(x<0?.66:-.66,1.82,0)],c:x<0?0xffa94d:0xb48cff}));
{const p=[],cl=[];PDR.forEach(r=>{const c=new THREE.Color(r.c);[[0,1],[1,2]].forEach(([a,b])=>{p.push(...r.pts[a].toArray(),...r.pts[b].toArray());cl.push(...c.toArray(),...c.toArray());});});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));pdaf.add(fatLines(new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.55}))));}
const pdph=new THREE.InstancedMesh(new THREE.SphereGeometry(.06,8,6),basic(0xffffff),PDR.length*3);pdaf.add(pdph);PDR.forEach((r,i)=>{for(let k=0;k<3;k++)pdph.setColorAt(i*3+k,new THREE.Color(r.c));});
function animPdaf(t){PDR.forEach((r,i)=>{for(let k=0;k<3;k++){const q=((t*.35+k/3+i*.13)%1)*2,s=Math.min(1,q|0);M.position.lerpVectors(r.pts[s],r.pts[s+1],q-s);M.scale.setScalar(1);M.updateMatrix();pdph.setMatrixAt(i*3+k,M.matrix);}});pdph.instanceMatrix.needsUpdate=true;}
function drawPdaf(){const d=+$('pdd').value,c=cx2('pdc'),Wc=330,Hc=150,n=48,sh=d*7,bl=.6+Math.abs(d)*4,T=x=>.12+.7*.5*(Math.tanh((x-18)/bl*1.2)-Math.tanh((x-30)/bl*1.2));
  c.fillStyle=PAL.paper;c.fillRect(0,0,Wc,Hc);c.font=FONT;
  [[-1,'#ffa94d','右 PD 读出（出瞳左半边的光）'],[1,'#b48cff','左 PD 读出（出瞳右半边的光）']].forEach(([sg,col,nm],k)=>{c.strokeStyle=col;c.lineWidth=2;c.beginPath();
    for(let i=0;i<=n;i++)c.lineTo(10+i/n*(Wc-20),Hc-24-T(i+sg*sh/2)*(Hc-50));c.stroke();c.fillStyle=col;c.fillText(nm,10,14+k*15);});
  c.fillStyle=PAL.ink;c.fillText(Math.abs(d)<.03?'两幅重合：已合焦':`错开 ${Math.abs(sh).toFixed(1)} 个像素，往${d>0?'右':'左'}错 → ${d>0?'后焦':'前焦'}`,10,Hc-6);
  $('pddo').value=Math.abs(d)<.03?'合焦':(d>0?'后焦 ':'前焦 ')+Math.abs(d).toFixed(2);}
$('pdd').oninput=drawPdaf;

/* ---------- 防抖：机身 vs 镜头 ---------- */
const ibis=new THREE.Group();ibis.visible=false;scene.add(ibis);
const rig=new THREE.Group(), mount=new THREE.Group();ibis.add(rig);rig.add(mount);
{const l=new THREE.DirectionalLight(0xffffff,.9);l.position.set(-3,6,6);ibis.add(l);
 const bw=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2,3.2,4)),new THREE.LineBasicMaterial({color:0x56657e}));bw.position.x=.6;rig.add(bw);
 const ln=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,3,32,1,true),std(0xe9e6df,{transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}));ln.rotation.z=Math.PI/2;ln.position.x=-2;rig.add(ln);
 const gl=new THREE.Mesh(new THREE.SphereGeometry(1.1,32,16),new THREE.MeshPhongMaterial({color:0xa9d4ff,transparent:true,opacity:.3,depthWrite:false}));gl.scale.x=.2;gl.position.x=-2;rig.add(gl);
 mount.add(new THREE.Mesh(new THREE.BoxGeometry(.06,1.2,1.8),std(0x2a3446)));
 const sp=new THREE.Mesh(new THREE.PlaneGeometry(1.8,1.2),basic(0x3b82f6,{transparent:true,opacity:.55,side:THREE.DoubleSide}));sp.rotation.y=Math.PI/2;sp.position.x=-.035;mount.add(sp);
 [[.85,0],[-.85,0],[0,1.2],[0,-1.2]].forEach(([y,z])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.2,y?.18:.9,y?1.2:.18),std(0xe0a52e,{metalness:.4,roughness:.4}));m.position.set(.15,y,z);rig.add(m);});
 const gy=new THREE.Mesh(new THREE.BoxGeometry(.3,.3,.3),std(0x19c2a0));gy.position.set(1.2,1.2,1.2);rig.add(gy);}
/* 镜头防抖组：镜筒里一片横移的小镜片，用琥珀色和机身里的蓝玻璃区分 */
const lensCorr=new THREE.Mesh(new THREE.SphereGeometry(.7,24,14),new THREE.MeshPhongMaterial({color:0xffcd66,transparent:true,opacity:.6,shininess:120,depthWrite:false}));
lensCorr.scale.x=.2;lensCorr.position.x=-1;rig.add(lensCorr);
[[.9,0],[-.9,0]].forEach(([y,z])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.16,.14,.9),std(0xe0a52e,{metalness:.4,roughness:.4}));m.position.set(-1,y,z);rig.add(m);});   // 镜头里的两个 VCM 线圈（示意）
const ibDot=new THREE.Mesh(new THREE.SphereGeometry(.08,12,8),basic(0xffe27a));rig.add(ibDot);
label(ibis,'镜头',V(-2,1.5,0));label(ibis,'传感器',V(0,-.85,1.3));label(ibis,'机身音圈电机',V(.2,1.2,0));label(ibis,'陀螺仪',V(1.2,1.65,1.2));label(ibis,'点光源在传感器上的像',V(-.3,.5,-1));label(ibis,'防抖镜片组',V(-1,-1.0,.7));
let ibMode=0;const IBM_LBL=['防抖：关','防抖：机身','防抖：镜头'],IBM_DESC=['防抖关：曝光期间像在传感器上划出拖影','机身防抖：传感器追着像跑，像几乎停在原地','镜头防抖：镜片组横移把光偏回来，像稳住'];
const ibHist=[];$('ibon').onclick=()=>{ibMode=(ibMode+1)%3;$('ibon').textContent=IBM_LBL[ibMode];ibHist.length=0;};$('ibon').textContent=IBM_LBL[0];
{const c=cx2('ibc'),Wc=330,Hc=150;c.fillStyle=PAL.paper;c.fillRect(0,0,Wc,Hc);} // 初始底色
function animIbis(t){const a=.035*(Math.sin(5.3*t)+.6*Math.sin(11.7*t+1.3)),b=.035*(Math.sin(4.1*t+2)+.6*Math.sin(9.3*t+.4));rig.rotation.z=a;rig.rotation.y=b;
  const E=6,dy=-2*Math.tan(a)*E,dz=2*Math.tan(b)*E;
  if(ibMode===2){                                    // 镜头防抖：镜片组横移，传感器不动，像稳在中心
    ibDot.position.set(-.07,0,0);mount.position.set(0,0,0);lensCorr.position.set(0,.16*dy,.16*dz);
    ibHist.push([.012*Math.sin(t*6.3),.012*Math.cos(t*4.9)]);                                       // 小残差示意，不完全归零
  }else{                                             // 关 / 机身
    ibDot.position.set(-.07,dy,dz);mount.position.set(0,ibMode===1?dy:0,ibMode===1?dz:0);lensCorr.position.set(0,0,0);
    ibHist.push([dy-mount.position.y,dz-mount.position.z]);
  }
  if(ibHist.length>90)ibHist.shift();
  const c=cx2('ibc'),Wc=330,Hc=150;c.fillStyle=PAL.paper;c.fillRect(0,0,Wc,Hc);c.strokeStyle=PAL.grid;c.lineWidth=1;
  for(let x=0;x<Wc;x+=15){c.beginPath();c.moveTo(x,0);c.lineTo(x,Hc);c.stroke();}for(let y=0;y<Hc;y+=15){c.beginPath();c.moveTo(0,y);c.lineTo(Wc,y);c.stroke();}
  c.strokeStyle=PAL.amber;c.lineWidth=4;c.lineCap='round';c.beginPath();ibHist.forEach(([y,z])=>c.lineTo(Wc/2+z*90,Hc/2-y*90));if(ibHist.length===1)c.lineTo(Wc/2+.1,Hc/2);c.stroke();c.lineWidth=1;
  c.font=FONT;c.fillStyle=PAL.ink;c.fillText(IBM_DESC[ibMode],8,14);c.fillStyle=PAL.dim;c.fillText('网格 = 像素（放大示意）',8,Hc-6);}
