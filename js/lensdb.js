/* 主页「常见镜头」卡片：数据 LENSES / LENS / selectLens 在 lens.js。
   视角按全画幅对角线 43.27 mm 算；入瞳 D = f / N，同样构图下 D 越大背景越虚。
   点卡片 = 换成这支镜头，并跳到第 5 步（光圈与虚化）看取景器效果。 */

const fov = f => Math.round(2 * Math.atan(43.27 / (2 * f)) * 180 / Math.PI);
const MOTOR = {XD: ['XD 线性马达', 'XD Linear Motor'], DDSSM: ['DDSSM 直驱超声马达', 'DDSSM (direct-drive SSM)'], DLM: ['双线性马达', 'Double Linear Motor']};
const motorTxt = (l, en) => `${l.m > 1 ? l.m + ' × ' : ''}${MOTOR[l.mt][en ? 1 : 0]}`;
const glassTxt = (l, en) => en ? l.sp.replace(/asph/g, 'aspherical') : l.sp.replace(/asph/g, '非球面').replace('fluorite', '萤石');
const elTxt = (l, en) => {
  const [e, g] = l.el.split('/');
  const base = en ? `${e} elements in ${g} groups` : `${e} 片 ${g} 组`;
  return l.fl ? base + (en ? ' (incl. 1 filter)' : '（含 1 片滤镜）') : base;
};

function renderLensDb() {
  lensLbl.textContent = lensName();   // applyLang 会把 3D 标签刷回原文，这里补回当前镜头名和片数
  const el = $('lensdb');
  if (!el) return;
  const en = typeof getLang === 'function' && getLang() === 'en';
  const open = el.querySelector('details')?.open;
  el.innerHTML = `<details${open ? ' open' : ''}><summary class="path-head">${en ? 'Common lenses' : '常见镜头'} (${LENSES.length})</summary>
    <p class="cap">${en ? 'Click a lens to use it, then see it in the Step 5 viewfinder. You can also switch lenses from the "Lens" menu above the zoom slider. FoV = full-frame diagonal; D = entrance pupil (f / N): the bigger D, the blurrier the background at the same framing.' : '点一支镜头就换上它，并跳到第 5 步在取景器里看效果；也可以在变焦滑块上方的「镜头」菜单里换。视角按全画幅对角线算；D = 入瞳直径（f / N），同样构图下 D 越大背景越虚。'}</p>
    <div class="ldb">${LENSES.map((l, i) => {
      const zoom = l.f.length > 1;
      const fl = zoom ? `${l.f[0]}-${l.f[1]} mm` : `${l.f[0]} mm`;
      const ap = l.N2 ? `f/${l.N}-${l.N2}` : `f/${l.N}`;
      const v = zoom ? `${fov(l.f[1])}-${fov(l.f[0])}°` : `${fov(l.f[0])}°`;
      const fMax = l.f[l.f.length - 1], D = Math.round(fMax / (l.N2 || l.N));
      return `<button type="button" class="ldb-c" data-i="${i}" aria-pressed="${l === LENS}"><b>${l.n}</b>
        <span>${fl} · ${ap} · ${en ? 'FoV' : '视角'} ${v}</span>
        <span>D ${D} mm · ${l.b} ${en ? 'blades' : '片叶片'} · ${l.g} g</span>
        <span>${elTxt(l, en)} · ${glassTxt(l, en)}</span>
        <span>${en ? 'AF: ' : '对焦：'}${motorTxt(l, en)}</span>
        <small>${en ? l.en : l.zh}</small></button>`;
    }).join('')}</div>
    <p class="cap">${en ? 'Specs checked against each model\'s spec / feature pages on sony.jp (2026-11). Where Sony gives a glass type but no count, only the type is listed.' : '规格核对自 sony.jp 各型号规格页与特长页（2026-11）。官方只写了种类没写片数的特殊镜片，这里只写种类。'}</p></details>`;
  el.querySelectorAll('.ldb-c').forEach(b => b.onclick = () => {
    selectLens(+b.dataset.i);
    if (typeof navigate === 'function') navigate({view: 'step', n: 5});
  });
}
renderLensDb();

/* 各品牌速览：卡口参数（法兰距 / 内径，mm）按厂商公布值；卡片只写可核实的事实，不写色彩好坏这类主观评价 */
const MOUNTS=[{id:'E',n:'Sony E',fl:18,d:46.1},{id:'RF',n:'Canon RF',fl:20,d:54},{id:'Z',n:'Nikon Z',fl:16,d:55},{id:'X',n:'Fujifilm X',fl:17.7,d:44},{id:'G',n:'Fujifilm G',fl:26.7,d:65},
  {id:'L',n:'L-Mount',fl:20,d:51.6},{id:'MFT',n:'M43',fl:19.25,d:38},{id:'M',n:'Leica M',fl:27.8,d:44},{id:'EF',n:'Canon EF',fl:44,d:54},{id:'F',n:'Nikon F',fl:46.5,d:44}];
const BRANDS=[
 {zh:'Sony',en:'Sony',m:['E'],c:['E 卡口（2010）；全画幅 α7 / α7R / α7S / α9 / α1，APS-C 也是 E 卡口。自家半导体部门做传感器，也供给很多别的厂商。','E mount (2010); full-frame α7 / α7R / α7S / α9 / α1, and APS-C on the same E mount. Its semiconductor arm makes the sensors and supplies many other brands.'],
  t:['实时追踪和眼部识别、堆栈式高速读出；α9 III（2023）是首款全局快门全画幅可换镜头相机；视频有 FX 系列和 S-Log3。','Real-time tracking and eye AF, fast stacked readout; the α9 III (2023) was the first full-frame interchangeable-lens camera with a global shutter; video via the FX line and S-Log3.'],
  l:['G Master（GM）旗舰、G、蔡司 ZA；E 卡口对第三方开放早，适马、腾龙、唯卓仕、三阳等镜头最多。','G Master (GM) flagship, G, Zeiss ZA; E opened to third parties early, so it has the most Sigma, Tamron, Viltrox and Samyang lenses.']},
 {zh:'Canon',en:'Canon',m:['RF','EF'],c:['RF 卡口（2018），EF 单反镜头转接几乎无损；EOS R 系列。','RF mount (2018); EF DSLR lenses adapt with almost no penalty; the EOS R series.'],
  t:['全像素双核对焦（Dual Pixel CMOS AF，2013 起）；电影机 Cinema EOS 和 Canon Log。','Dual Pixel CMOS AF (since 2013); Cinema EOS and Canon Log for video.'],
  l:['红圈 L 镜头；RF 镜头有控制环，出过 28-70mm f/2 这样的恒定 f/2 变焦。对第三方自动对焦镜头开放得晚，2024 年起先放开 APS-C（RF-S）。','Red-ring L lenses; RF lenses add a control ring, including a constant f/2 28-70mm zoom. Third-party AF lenses came late, with APS-C (RF-S) opened first in 2024.']},
 {zh:'Nikon',en:'Nikon',m:['Z','F'],c:['Z 卡口（2018）：内径 55 mm、法兰距 16 mm，是全画幅无反里最大的口径之一；F 单反镜头可转接。','Z mount (2018): 55 mm throat and 16 mm flange, among the largest full-frame mirrorless mounts; F DSLR lenses adapt.'],
  t:['Z9（2021）、Z8 取消机械快门，靠堆栈式传感器高速读出；2024 年收购 RED，视频多了 N-RAW / R3D。','The Z9 (2021) and Z8 drop the mechanical shutter, relying on fast stacked readout; buying RED in 2024 brought N-RAW / R3D video.'],
  l:['S-Line 高端线；Noct 58mm f/0.95 是大口径卡口的标志作。','The S-Line; the Noct 58mm f/0.95 shows off the wide mount.']},
 {zh:'富士',en:'Fujifilm',m:['X','G'],c:['X 卡口 APS-C（2012），G 卡口中画幅 GFX（44 × 33 mm，2017）。','X mount APS-C (2012) and G mount medium-format GFX (44 × 33 mm, 2017).'],
  t:['X-Trans 滤色片（6 × 6 不规则排列，省掉低通滤镜）；胶片模拟（Provia、Velvia、Classic Chrome、Acros 等）；快门、ISO 转盘和光圈环的复古操作。','X-Trans filter array (an irregular 6 × 6 pattern that drops the low-pass filter); film simulations (Provia, Velvia, Classic Chrome, Acros and more); retro shutter and ISO dials and aperture rings.'],
  l:['XF / GF 镜头多带光圈环；中画幅镜头比全画幅大一圈。','XF / GF lenses mostly have aperture rings; medium-format lenses are a size up from full frame.']},
 {zh:'松下',en:'Panasonic',m:['L','MFT'],c:['M43 的 G / GH 系列，全画幅 S 系列用 L 卡口（2018 年和徕卡、适马组成 L 卡口联盟）。','G / GH series on Micro Four Thirds, full-frame S series on L-Mount (the 2018 L-Mount Alliance with Leica and Sigma).'],
  t:['视频功能做得早：GH 系列、V-Log、不限时录制、机内实时 LUT；长期用 DFD 反差对焦，S5II（2023）起换成相位混合对焦。','Early on video: the GH line, V-Log, unlimited recording, in-camera real-time LUTs; long relied on DFD contrast AF before moving to phase-hybrid AF with the S5II (2023).'],
  l:['Lumix S / S Pro；M43 上有徕卡认证的 Leica DG 镜头。','Lumix S / S Pro; Leica DG lenses certified by Leica on Micro Four Thirds.']},
 {zh:'OM System',en:'OM System',m:['MFT'],c:['原奥林巴斯影像业务（2021 起为 OM Digital Solutions），M43 画幅。','Formerly Olympus imaging (OM Digital Solutions since 2021), Micro Four Thirds.'],
  t:['机身防抖很强、防尘防水；计算功能多：Live ND（电子 ND）、Live Composite（实时合成星轨光绘）、高像素合成、机内景深合成。','Very strong in-body stabilization and weather sealing; many computational modes: Live ND (electronic ND), Live Composite (live star-trail and light-painting composites), High Res Shot, in-camera focus stacking.'],
  l:['M.Zuiko；2 倍裁切让长焦很小，野生动物、户外常用。','M.Zuiko; the 2× crop makes telephotos small, popular for wildlife and outdoors.']},
 {zh:'徕卡',en:'Leica',m:['M','L'],c:['M 旁轴（M3 1954 年），SL / CL 用 L 卡口，Q 是固定 28mm 镜头的全画幅。','M rangefinders (the M3 in 1954), SL / CL on L-Mount, the Q a full-frame camera with a fixed 28mm lens.'],
  t:['M 系统手动对焦、旁轴取景；M Monochrom 去掉了彩色滤色片，只拍黑白，同样像素下更锐、更干净。','Manual-focus rangefinder M system; the M Monochrom removes the color filter array for black and white only, sharper and cleaner at the same pixel count.'],
  l:['Noctilux、Summilux、Summicron 按最大光圈分档；和手机合作：华为（2016–2022）、小米（2022 起）。','Noctilux, Summilux and Summicron tiered by maximum aperture; phone partners: Huawei (2016–2022), Xiaomi (from 2022).']},
 {zh:'哈苏',en:'Hasselblad',m:[],note:['X 系统用自家的 XCD 卡口（法兰距约 18 mm），没有画进图里。','The X system uses its own XCD mount (about 18 mm flange), not drawn in the chart.'],c:['中画幅（X 系统，如 X2D 100C，2022）；2017 年起大疆控股。','Medium format (X system, e.g. the X2D 100C, 2022); majority-owned by DJI since 2017.'],
  t:['XCD 镜头多为镜间快门，闪光任何快门速度都能同步；HNCS 色彩方案；和 OPPO、一加的手机合作。','Most XCD lenses have leaf shutters, so flash syncs at any shutter speed; the HNCS color system; phone partnership with OPPO and OnePlus.'],
  l:['XCD 系列，镜头里自带快门。','The XCD line, with the shutter in the lens.']},
 {zh:'适马',en:'Sigma',m:['L'],c:['以镜头为主；相机有 fp（很小的全画幅）和 Foveon 三层传感器的机型；L 卡口联盟成员。','Mainly lenses; cameras include the tiny full-frame fp and models with three-layer Foveon sensors; an L-Mount Alliance member.'],
  t:['Foveon 每个像素纵向分三层吸收红绿蓝，不用拜耳滤色片。','Foveon stacks red, green and blue absorption vertically in every pixel, with no Bayer filter.'],
  l:['2012 年起分 Art（画质优先）、Contemporary（轻便）、Sports（长焦运动）三条线，做 E、L、X、RF-S 等多个卡口。','Since 2012 split into Art (image quality first), Contemporary (light) and Sports (long and fast) lines, made for E, L, X, RF-S and more.']},
 {zh:'腾龙',en:'Tamron',m:[],note:['不做相机，图上不高亮。','Makes no cameras, so nothing is highlighted.'],c:['第三方镜头厂，不做相机。','A third-party lens maker; no cameras.'],
  t:['擅长小巧的大光圈变焦和大倍率旅行变焦，比如 28-75mm f/2.8、18-300mm。','Known for compact fast zooms and long-range travel zooms such as the 28-75mm f/2.8 and 18-300mm.'],
  l:['主要做 E、X、Z、RF-S 卡口。','Mainly for E, X, Z and RF-S mounts.']},
 {zh:'蔡司',en:'Zeiss',m:[],note:['现在不做可换镜头相机，图上不高亮。','Makes no interchangeable-lens cameras today, so nothing is highlighted.'],c:['光学老牌，相机镜头之外还做显微镜、半导体光刻镜头。','A historic optics maker; besides camera lenses it builds microscopes and semiconductor lithography optics.'],
  t:['T* 多层镀膜；1935 年蔡司的 Smakula 发明了减反射镀膜。','T* multicoating; Zeiss\'s Smakula invented anti-reflection coating in 1935.'],
  l:['Otus、Milvus（单反手动）、Batis（E 自动对焦）、Loxia（E 手动）；和 Sony（ZA）、vivo 手机合作。','Otus and Milvus (manual, DSLR), Batis (E autofocus), Loxia (E manual); partners Sony (ZA) and vivo phones.']},
];
let brandI=0;
function drawBrand(){const c=cx2('mounts'),W=320,H=220,b=BRANDS[brandI],en=typeof getLang==='function'&&getLang()==='en';
  const px=fl=>36+(fl-14)/(48-14)*(W-52), py=d=>H-28-(d-34)/(68-34)*(H-46);
  c.fillStyle=PAL.paper;c.fillRect(0,0,W,H);c.font=FONT;c.strokeStyle=PAL.grid;c.lineWidth=1;c.fillStyle=PAL.dim;
  [20,30,40].forEach(fl=>{c.beginPath();c.moveTo(px(fl),16);c.lineTo(px(fl),H-28);c.stroke();c.fillText(fl+'',px(fl)-6,H-14);});
  [40,50,60].forEach(d=>{c.beginPath();c.moveTo(36,py(d));c.lineTo(W-16,py(d));c.stroke();c.fillText(d+'',12,py(d)+4);});
  c.fillStyle=PAL.ink;c.fillText(en?'throat diameter (mm) vs flange distance (mm)':'卡口内径（mm）↑ 法兰距（mm）→',40,12);
  c.fillStyle=PAL.dim;c.fillText(en?'mirrorless':'无反',px(17)-8,py(36));c.fillText(en?'DSLR':'单反',px(44),py(36));
  MOUNTS.forEach(m=>{const on=b.m.includes(m.id),x=px(m.fl),y=py(m.d);c.fillStyle=on?PAL.accent:'#9a9184';c.beginPath();c.arc(x,y,on?5:3.5,0,7);c.fill();
    c.font=on?'bold '+FONT:FONT;c.fillStyle=on?PAL.accent:PAL.dim;const w=c.measureText(m.n).width;   // 默认放右边；太靠右放左边；Z 放上面免得压住 RF，L 放下面
    if(m.id==='Z')c.fillText(m.n,x-8,y-8);else if(m.id==='L')c.fillText(m.n,x+6,y+12);else c.fillText(m.n,x+6+w>W-4?x-w-6:x+6,y+4);c.font=FONT;});
  document.querySelectorAll('#brandbtns button').forEach((x,i)=>x.setAttribute('aria-pressed',String(i===brandI)));
  const k=en?1:0;$('brando').innerHTML=`<b>${en?b.en:b.zh}</b>　${b.c[k]}<br><b>${en?'Signature tech':'标志技术'}</b>　${b.t[k]}<br><b>${en?'Lenses':'镜头'}</b>　${b.l[k]}`+(b.note?`<br><i>${b.note[k]}</i>`:'');}
$('brandbtns').innerHTML=BRANDS.map((b,i)=>`<button type="button" data-brand="${i}">${b.zh}</button>`).join('');
document.querySelectorAll('#brandbtns button').forEach(x=>x.onclick=()=>{brandI=+x.dataset.brand;drawBrand();});
drawBrand();
