/* 第 7 章「拍摄效果」：点效果按钮，镜头 / 焦距 / 对焦 / 光圈 / 快门 / ISO 动画过渡到预设值，
   3D 里镜片组、光圈叶片、光路和对焦平面跟着变，取景器（lens.js 的 drawVF）实时出效果。
   参数动不出来的效果（追焦、爆炸变焦、星轨、星芒、剪影、移轴、透视、夜景、人像）在取景器里另画：
   lens.js 里读 st.fx / st.pd / st.dark / st.nf，其余在下面 drawVF 外面包一层后期。
   依赖：lens.js（st、rebuild、selectLens、LENSES、NS、TS、ISOS、img、W、HH、PX、vf、vg、LIGHTS、ballX），app.js（step、STEPS）。 */

/* lens: LENSES 下标；f 焦距；s 对焦距离 m；N 光圈值；t 快门秒；iso 不写 = 自动按曝光挑；
   fx 取景器特效；pd 相机前后挪的米数（透视）；dark 场景比白天暗几档；nf 噪声倍数 */
const FX = [
  {id:'shallow', cat:'dof', zh:'浅景深人像', en:'Shallow-DOF portrait', lens:5, f:85, s:3, N:1.8, t:1/250,
   how:['85mm f/1.8 对焦主体，人离背景灯远：主体清楚，前景和背景都化开','85mm f/1.8 focused on the subject, lights far behind: subject sharp, foreground and background melt']},
  {id:'bokeh', cat:'dof', zh:'大圆光斑', en:'Big round bokeh', lens:7, f:135, s:3, N:1.8, t:1/250,
   how:['135mm f/1.8、11 片圆形叶片，背景灯在 8 m：光斑直径 ≈ f²/(N·(S−f)) 最大；注意画面边缘的猫眼','135mm f/1.8, 11 rounded blades, lights at 8 m: disc ≈ f²/(N·(S−f)) is largest; note the cat\'s eyes at the edges']},
  {id:'deep', cat:'dof', zh:'全景深风光', en:'Front-to-back sharp', lens:3, f:28, s:2.4, N:11, t:1/15,
   how:['28mm f/11 对焦到超焦距（约 2.4 m）：从 1.2 m 到无限远都清楚','28mm f/11 focused at the hyperfocal distance (≈2.4 m): sharp from 1.2 m to infinity']},
  {id:'tilt', cat:'dof', zh:'移轴微缩', en:'Tilt-shift miniature', lens:3, f:70, s:3, N:8, t:1/250, fx:'tilt',
   how:['移轴镜头把焦平面倾斜，只留一条清楚带；或后期上下渐变模糊 + 提饱和，配合俯拍','A tilt lens slants the focal plane to leave one sharp band; or blur top and bottom in post, add saturation, shoot from above']},
  {id:'freeze', cat:'motion', zh:'高速凝固', en:'Freeze motion', lens:0, f:100, s:3, N:2, t:1/4000,
   how:['1/4000 s，光圈开大、ISO 自动拉高：飞动的小球凝固成一个点','1/4000 s with a wide aperture and auto ISO: the moving ball freezes into a dot']},
  {id:'slow', cat:'motion', zh:'慢门拉丝', en:'Slow-shutter streak', lens:0, f:100, s:3, N:16, t:1/4,
   how:['1/4 s、f/16，上三脚架：运动的小球拖成一条线；白天要加 ND 减光镜才不过曝','1/4 s at f/16 on a tripod: the ball streaks into a line; in daylight add an ND filter to avoid overexposure']},
  {id:'pan', cat:'motion', zh:'追焦', en:'Panning', lens:0, f:100, s:3, N:8, t:1/15, fx:'pan',
   how:['1/15–1/125 s，相机跟着主体平移：主体清楚，背景拉成横线','1/15–1/125 s while swinging the camera with the subject: subject sharp, background smeared into lines']},
  {id:'zoom', cam:[-4, 2.5, 6], look:[-4.5, 0, 0], cat:'motion', zh:'爆炸变焦', en:'Zoom burst', lens:0, f:100, s:3, N:11, t:1/4, fx:'zoom',
   how:['1/4 s 曝光的同时转变焦环：画面从中心向外放射','Turn the zoom ring during a 1/4 s exposure: streaks radiate from the center']},
  {id:'trails', cam:[-6, 6, 16], look:[-10, 4, -4], cat:'motion', zh:'星轨', en:'Star trails', lens:3, f:40, s:30, N:2.8, t:1/4, dark:8, fx:'trails',
   how:['广角大光圈（如 24mm f/1.4），三脚架，单张 15–30 s 连拍上百张再叠加（或一次曝光 30 分钟以上）','A wide fast lens (e.g. 24mm f/1.4) on a tripod: shoot hundreds of 15–30 s frames and stack them (or one 30-minute-plus exposure)']},
  {id:'sil', grp:0, cat:'light', zh:'逆光剪影', en:'Backlit silhouette', lens:0, f:85, s:3, N:8, t:1/1000, fx:'sil',
   how:['按亮背景测光（或减 2–3 档曝光补偿），主体压成全黑的轮廓','Meter for the bright background (or dial −2 to −3 EV): the subject becomes a black outline']},
  {id:'star', grp:0, cat:'light', zh:'星芒', en:'Sunstar / starburst', lens:3, f:24, s:3, N:16, t:1/15, fx:'star',
   how:['f/11–f/16 拍点光源：叶片奇数时芒数 = 叶片数 × 2（11 片 → 22 芒），偶数时 = 叶片数','f/11–f/16 on point lights: odd blade counts give 2× spikes (11 blades → 22), even counts give one per blade']},
  {id:'hdr', grp:1, cat:'light', zh:'HDR 明暗都有', en:'HDR, detail in both ends', lens:0, f:85, s:3, N:4, t:1/250, fx:'hdr',
   how:['包围曝光（−2 / 0 / +2）合成，或手机 HDR：压高光、提暗部、保留局部对比','Bracket −2 / 0 / +2 and merge, or phone HDR: pull highlights, lift shadows, keep local contrast']},
  {id:'wide', cat:'persp', zh:'广角夸张透视', en:'Wide-angle exaggeration', lens:1, f:16, s:2.3, N:4, t:1/250, pd:-.7, fx:'wide',
   how:['16mm 走近到主体跟前：主体一样大，前景变得巨大、背景缩得很小','16mm walked up close: the subject stays the same size, the foreground balloons and the background shrinks']},
  {id:'tele', cat:'persp', zh:'长焦压缩', en:'Telephoto compression', lens:9, f:400, s:23, N:6.3, t:1/500, pd:20, fx:'tele',
   how:['400mm 退到 20 多米外：主体一样大，背景被「拉近」放大，前后像贴在一起','400mm from 20+ m back: the subject stays the same size, the background is pulled in and enlarged, layers stack together']},
  {id:'night', cat:'comp', zh:'夜景模式', en:'Night mode', lens:3, f:50, s:3, N:2.8, t:1/15, iso:3200, dark:8, nf:.25,
   how:['手持连拍 16 张 1/15 s，对齐后叠加：亮度够了，噪声降到 1/√16 = 1/4','16 handheld 1/15 s frames aligned and stacked: bright enough, with noise cut to 1/√16 = 1/4']},
  {id:'portrait', cat:'comp', zh:'人像模式', en:'Portrait mode', lens:3, f:60, s:3, N:8, t:1/250, fx:'portrait',
   how:['镜头本身几乎全清楚（看 3D 里光圈很小）；算法估出景深图，再把前景背景按距离模糊','The optics keep almost everything sharp (see the small aperture in 3D); software estimates depth and blurs by distance']},
  /* ---------- 第二批 ---------- */
  {id:'fgblur', cat:'dof', zh:'前景虚化', en:'Foreground blur', lens:4, f:50, s:3, N:1.2, t:1/1000,
   how:['50mm f/1.2，镜头贴近前景的叶子，对焦后面的主体：前景化成一层柔和的色块','50mm f/1.2 right up to the leaves, focused on the subject behind: the foreground melts into a soft wash']},
  {id:'stack', cam:[-4, 7, 26], look:[-26, 0, 0], cat:'dof', zh:'景深合成', en:'Focus stacking', lens:6, f:90, s:1.2, N:4, t:1/250, fx:'stack',
   how:['三脚架，焦点从近到远拍一串（3D 里对焦平面在扫），每层取最清楚的合成：大光圈也能前后全清楚','On a tripod, shoot a series focused near to far (the 3D focal plane sweeps), keep the sharpest of each layer: everything sharp even at a wide aperture']},
  {id:'nervous', cat:'dof', zh:'二线性焦外', en:'Nervous bokeh', lens:7, f:135, s:3, N:1.8, t:1/250, fx:'nervous',
   how:['球差欠校正的镜头，焦后光斑外圈亮、中间暗，背景里的细线被画成两条，看着「躁」（左）；校正好或略过校正的镜头光斑中间亮、边缘柔，背景化得开（右）。拍的时候换个没有细枝条的背景，或让背景再远一点','With undercorrected spherical aberration, background bokeh has bright rims and dim centers and thin lines turn into double lines that look busy (left); a well-corrected or slightly overcorrected lens gives bright centers and soft edges, so the background melts (right). When shooting, pick a background without fine branches or push it farther away']},
  {id:'onion', cat:'dof', zh:'洋葱圈', en:'Onion-ring bokeh', lens:7, f:135, s:3, N:1.8, t:1/250, fx:'onion',
   how:['非球面镜片表面留下的细微起伏，让大光斑里出现一圈圈同心纹，像洋葱切面；收小光圈光斑变小、纹路跟着缩小但不会消失，关键看非球面的加工精度（Sony XA 标称面精度 0.01 µm）','Tiny ripples left on aspherical surfaces put concentric rings inside large bokeh discs, like a sliced onion; stopping down shrinks the discs and the rings with them but does not remove them; it comes down to how precisely the asphere is made (Sony quotes 0.01 µm surface precision for XA elements)']},
  {id:'paint', cam:[-12, 1.6, 6], look:[-19, 0.6, 0], cat:'motion', zh:'光绘', en:'Light painting', lens:3, f:50, s:3, N:8, t:1/4, dark:9, fx:'paint',
   how:['暗处 B 门曝光 10–30 s，拿灯在主体前画：光走过的路都留在照片里，人穿深色衣服不会留影','Bulb exposure of 10–30 s in the dark, draw with a light in front of the subject: its whole path stays in the photo, a person in dark clothes leaves no trace']},
  {id:'lapse', cam:[-36, 14, 130], look:[-24, 10, 0], cat:'motion', zh:'延时摄影', en:'Time-lapse', lens:3, f:50, s:3, N:8, t:1/250, fx:'lapse',
   how:['间隔 2–10 s 拍几百张，合成视频：几小时的太阳东升西落压成几秒；曝光和白平衡要锁定','Shoot hundreds of frames 2–10 s apart and make a video: hours of sunrise to sunset in seconds; lock exposure and white balance']},
  {id:'afs', cat:'motion', zh:'单次对焦', en:'Single AF (AF-S)', lens:0, f:100, s:3, N:2.8, t:1/1000, fx:'afs',
   how:['单次对焦（AF-S / One Shot）：半按对上就锁定，之后主体怎么动都不再调整（小球跑出框，框也不跟）；适合静物、风光、摆拍。对完再转机位构图，焦平面会跟着转（余弦误差），大光圈近拍要小心','Single AF (AF-S / One Shot): half-press locks focus once it is found and never adjusts again however the subject moves (the ball leaves the box and the box stays put); for still life, landscapes and posed shots. Recomposing after focusing swings the focal plane (cosine error), which matters wide open up close']},
  {id:'afc', cat:'motion', zh:'连续对焦 + 追踪', en:'Continuous AF + tracking', lens:0, f:100, s:3, N:2.8, t:1/1000, fx:'afc',
   how:['连续对焦（AF-C / AI Servo）+ 追踪：半按期间一直在对，框跟着主体走，相机还会预测下一刻主体在哪；拍运动、儿童、宠物都用它。多数相机默认对不上也会放快门（释放优先）','Continuous AF (AF-C / AI Servo) + tracking: focus keeps adjusting while half-pressed, the box follows the subject and the camera predicts where it will be next; the mode for sports, children and pets. Most cameras fire even if focus is not confirmed (release priority)']},
  {id:'eyeaf', cat:'motion', zh:'眼部识别', en:'Eye AF', lens:0, f:100, s:3, N:2.8, t:1/1000, fx:'eyeaf',
   how:['主体识别 / 眼部识别：神经网络先找出人、动物、车，再把焦点锁到眼睛上；大光圈人像景深只有几厘米，对在眼睛还是鼻尖差别很大。侧脸、墨镜、头发挡眼时可能跳到别处','Subject / eye detection: a neural network finds people, animals or vehicles, then locks onto the eye; a wide-open portrait has only a few centimetres of depth of field, so eye versus nose tip matters. Profiles, sunglasses or hair over the eyes can make it jump elsewhere']},
  {id:'highkey', grp:1, cat:'light', zh:'高调', en:'High key', lens:0, f:85, s:3, N:2.8, t:1/250, ev:1.5, fx:'highkey',
   how:['曝光 +1 到 +2 档、背景打亮、少阴影：画面明亮轻盈，主体别过曝','+1 to +2 EV, bright background, few shadows: light and airy, keep the subject from clipping']},
  {id:'lowkey', grp:1, cat:'light', zh:'低调', en:'Low key', lens:0, f:85, s:3, N:4, t:1/250, ev:-2, fx:'lowkey',
   how:['暗背景，只用一束侧光照主体，曝光 −1 到 −2 档：大面积暗部衬托亮处','Dark background, one side light on the subject, −1 to −2 EV: large shadows set off the highlights']},
  {id:'golden', grp:0, cam:[-16, 9, 62], look:[0, 3, 0], cat:'light', zh:'黄金时刻', en:'Golden hour', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'golden',
   how:['日出后、日落前约 1 小时：太阳低、光暖、影子长（看 3D 里太阳落低、光变橙）','About an hour after sunrise or before sunset: low warm sun, long shadows (watch the 3D sun drop and turn orange)']},
  {id:'blue', grp:0, cam:[-16, 9, 62], look:[0, 3, 0], cat:'light', zh:'蓝调时刻', en:'Blue hour', lens:0, f:85, s:3, N:2.8, t:1/15, dark:6, fx:'blue',
   how:['日落后约 20–40 分钟：太阳落到地平线下，天空深蓝、灯刚亮，三脚架慢门','About 20–40 min after sunset: sun below the horizon, deep blue sky, lights just on; tripod and slow shutter']},
  {id:'warm', grp:2, cat:'light', zh:'暖调', en:'Warm tone', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'warm',
   how:['白平衡色温调高（如 7000 K）或往琥珀方向偏移：画面偏暖、温馨','Raise the white-balance temperature (e.g. 7000 K) or shift toward amber: warm and cozy']},
  {id:'cool', grp:2, cat:'light', zh:'冷调', en:'Cool tone', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'cool',
   how:['白平衡色温调低（如 3800 K）或往蓝方向偏移：画面偏冷、安静','Lower the white-balance temperature (e.g. 3800 K) or shift toward blue: cool and calm']},
  {id:'bw', grp:2, cat:'light', zh:'黑白', en:'Black and white', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'bw',
   how:['黑白模式；后期用红色通道压暗蓝天、提亮皮肤，层次更强','Monochrome mode; in post use the red channel to darken blue sky and brighten skin for more separation']},
  {id:'film', grp:2, cat:'light', zh:'胶片感', en:'Film look', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'film',
   how:['胶片模拟或 LUT：暗部略抬、高光柔和、偏一点暖、加颗粒和暗角','Film simulation or LUT: lifted blacks, soft highlights, a little warmth, grain and vignette']},
  {id:'mixed', grp:2, cat:'light', zh:'混合光', en:'Mixed lighting', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'mixed',
   how:['室内钨丝灯（约 2700–3200 K）加窗外日光（约 5500 K）：白平衡只能顾一边，定在日光则灯光一侧发橙（左），定在钨丝灯则窗光一侧发蓝。办法：关掉一种光、给灯加蓝色滤纸（CTB）或给闪光加橙色滤纸（CTO）把色温统一，或者干脆把暖色留作氛围','Indoor tungsten (about 2700–3200 K) plus window daylight (about 5500 K): white balance can only suit one; set daylight and the lamp side turns orange (left), set tungsten and the window side turns blue. Fixes: switch one off, gel the lamp blue (CTB) or the flash orange (CTO) so the temperatures match, or keep the warmth as mood']},
  {id:'graycard', grp:2, cat:'light', zh:'灰卡定白平衡', en:'Gray-card white balance', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'graycard',
   how:['大片草地或彩色墙会把自动白平衡带偏：它默认整个画面平均下来该是灰的，就往反方向补色，草多就偏品红（左，连灰卡都染了色）。拍一张 18% 灰卡，用它定自定义白平衡或后期用吸管点一下，颜色就准了（右）','Large areas of grass or a colored wall pull auto white balance off: it assumes the frame averages to gray and compensates the other way, so lots of grass pushes everything magenta (left, even the gray card is tinted). Shoot an 18% gray card and use it for custom white balance or the eyedropper in post, and color comes out right (right)']},
  {id:'flare', grp:0, cam:[-16, 9, 62], look:[0, 3, 0], cat:'light', zh:'眩光', en:'Lens flare', lens:3, f:55, s:3, N:5.6, t:1/500, fx:'flare',
   how:['让太阳在画面边缘，选镀膜少的老镜头：光在镜片之间来回反射，沿一条线出现光斑','Put the sun at the frame edge and use a lightly coated lens: light bounces between elements and leaves ghosts along a line']},
  {id:'hood', grp:0, cam:[-16, 9, 62], look:[0, 3, 0], cat:'light', zh:'加遮光罩', en:'Add a lens hood', lens:3, f:55, s:3, N:5.6, t:1/500, fx:'hood',
   how:['太阳在画框外斜着照进镜头：没装遮光罩时，光打在前组上来回反射，出现一串鬼影和一层发灰的杂光（左）；装上遮光罩把画外的光挡掉，画面干净、对比回来（右）','Sun just outside the frame, shining into the lens at an angle: without a hood the light hits the front element and bounces around, leaving a string of ghosts and a gray veil (left); a hood blocks the out-of-frame light and contrast returns (right)']},
  {id:'uvghost', grp:0, cat:'light', zh:'UV 镜鬼影', en:'Filter ghosts', lens:0, f:85, s:3, N:2.8, t:1/15, dark:6, fx:'uvghost',
   how:['夜里拍路灯，镜头前多一片平板 UV / 保护镜：光在滤镜和传感器之间来回反射，在和每盏灯关于画面中心对称的位置多出一个鬼影。夜景、逆光时把保护镜摘掉，或换多层镀膜的','Street lights at night with a flat UV / protective filter in front: light bounces between the filter and the sensor, adding a ghost at the point mirrored through the frame center from each light. Remove the filter for night and backlit scenes, or use a multi-coated one']},
  {id:'haze', grp:3, cam:[-16, 7, 26], look:[-27, 1, 0], cat:'light', zh:'发闷', en:'Hazy and flat', lens:0, f:85, s:3, N:5.6, t:1/250, fx:'haze',
   how:['雾霾天、顺光大平光、镜头前组有指纹：空气和镜片散开的光给整张图铺一层灰，黑位抬起，对比和饱和都掉（3D 里远处蒙上雾）','Haze, flat front light or a smudged front element: light scattered by the air and the glass lays a gray veil over the frame, lifting blacks and draining contrast and color (the 3D view fogs up in the distance)']},
  {id:'dehaze', grp:3, cam:[-16, 7, 26], look:[-27, 1, 0], cat:'light', zh:'去雾', en:'Dehaze', lens:0, f:85, s:3, N:5.6, t:1/250, fx:'dehaze',
   how:['后期「去雾」+10 到 +20：估出那层灰有多厚再减掉（左原片、右去雾后）；加太多天空发黑、边缘出光晕','Dehaze +10 to +20 in post: estimate how thick the veil is and subtract it (original left, dehazed right); too much darkens the sky and leaves halos on edges']},
  {id:'cpl', grp:3, cam:[-18, 4, 9], look:[-11, 0, 0], cat:'light', zh:'偏振镜', en:'Polarizer', lens:0, f:85, s:3, N:5.6, t:1/125, fx:'cpl',
   how:['镜头前加圆偏振镜（CPL），边看边转到天空最暗：和太阳成 90° 的天空压得最深，树叶和水面的反光也去掉，颜色更浓；会吃掉 1–2 档光','Screw on a circular polarizer (CPL) and turn it until the sky is darkest: sky 90° from the sun deepens most, glare on leaves and water drops away, colors get richer; costs 1–2 stops of light']},
  {id:'ettr', grp:3, cat:'light', zh:'向右曝光', en:'Expose to the right', lens:0, f:85, s:3, N:2, t:1/60, dark:4, nf:.5, fx:'ettr',
   how:['暗光下只要高光不溢出，宁可多曝 +0.7 到 +1 档（放慢快门或开大光圈，不是提 ISO），后期再压回：左边按正常曝光拍、后期提亮，暗部噪点多；右边向右曝光，暗部干净','In dim light, as long as highlights do not clip, give +0.7 to +1 EV more light (slower shutter or wider aperture, not more ISO) and pull it back in post: left was shot normally and brightened later, with noisy shadows; right was exposed to the right, with clean shadows']},
  {id:'fisheye', cat:'persp', zh:'鱼眼', en:'Fisheye', lens:3, f:40, s:3, N:5.6, t:1/250, fx:'fisheye',
   how:['鱼眼镜头 180° 视角：直线向外弯，越靠边越弯；水平线过中心才是直的','Fisheye lens, 180° view: straight lines bow outward, more toward the edges; a horizon through the center stays straight']},
  {id:'grid', cat:'persp', zh:'三分法构图', en:'Rule of thirds', lens:0, f:85, s:3, N:2.8, t:1/250, fx:'grid',
   how:['打开取景器网格，主体放在三分线交点、地平线放在三分线上；引导线从边角引向主体','Turn on the grid, put the subject on a third-line intersection and the horizon on a third line; let leading lines run in from a corner']},
  {id:'phi', cat:'persp', lens:0, f:85, s:3, N:2.8, t:1/250, zh:'黄金分割', en:'Golden ratio grid', fx:'phi',
   how:['线落在 0.382 和 0.618 处（1 : 1.618），比三分法的 1/3、2/3 更靠中间一点；主体或地平线放在线上、交点上','Lines at 0.382 and 0.618 (1 : 1.618), slightly closer to the middle than the thirds; place the subject or horizon on a line or intersection']},
  {id:'spiral', cat:'persp', lens:0, f:85, s:3, N:2.8, t:1/250, zh:'黄金螺旋', en:'Golden spiral', fx:'spiral',
   how:['在画框里一层层切出正方形，四分之一圆弧连成螺旋；视线顺着螺旋走到「眼」的位置，主体放那里','Squares cut from the frame one after another, joined by quarter arcs into a spiral; the eye follows it to the "eye", where the subject goes']},
  {id:'diag', cat:'persp', lens:0, f:85, s:3, N:2.8, t:1/250, zh:'对角线构图', en:'Diagonal method', fx:'diag',
   how:['两条对角线，加上从另外两个角向对角线作的垂线；把主要线条、视线方向放在对角线上，画面更有动势','The two diagonals plus perpendiculars from the other corners; laying main lines and gaze along the diagonals adds movement']},
  {id:'center', cat:'persp', lens:0, f:85, s:3, N:2.8, t:1/250, zh:'中心对称', en:'Centered symmetry', fx:'center',
   how:['主体放正中间，左右（或上下）对称：倒影、建筑、走廊、正面人像都适合；只要有一点不对称就会很显眼，要对齐','Subject dead center with left-right (or top-bottom) symmetry: reflections, architecture, corridors, frontal portraits; any slight asymmetry stands out, so align carefully']},
  {id:'pano', cat:'persp', zh:'全景视差', en:'Panorama parallax', lens:3, f:35, s:3, N:8, t:1/125, fx:'pano',
   how:['转动相机接全景时，要绕镜头的入瞳（无视差点）转。绕三脚架螺丝转（偏后约 10 cm），近处和远处的相对位置会变，接缝处近处的东西出现重影（左）；用全景云台把入瞳移到转轴上就拼得干净（右）。只拍远景时影响很小','When rotating for a panorama, turn about the lens\'s entrance pupil (the no-parallax point). Turning about the tripod screw (about 10 cm behind) shifts near objects against far ones, and the near ones ghost at the seam (left); a panoramic head that puts the pupil on the axis stitches cleanly (right). Distant-only scenes barely care']},
  {id:'superres', cam:[-1.5, 1.1, 2.4], look:[0, 0, 0], cat:'comp', zh:'超分辨率', en:'Super-resolution', lens:0, f:85, s:3, N:5.6, t:1/250, fx:'superres',
   how:['传感器按半个像素挪 4–16 次连拍（3D 里传感器在微动），合成后每个点颜色完整、细节更多；主体要静止','The sensor shifts by half a pixel for 4–16 shots (the 3D sensor jiggles); merged, every point has full color and more detail; subject must hold still']},
  {id:'astro', cam:[-6, 6, 16], look:[-10, 4, -4], cat:'comp', zh:'天文模式', en:'Astro mode', lens:3, f:35, s:30, N:2.8, t:1/4, dark:9, nf:.2, fx:'astro',
   how:['三脚架，手机自动连拍几分钟（每张 15 s 左右），对齐星点叠加，地景单独处理：星星是点不是线','On a tripod the phone shoots for minutes (≈15 s each), aligns the stars and stacks them, treats the foreground separately: stars stay points, not trails']},
];

const FX_GRP = [['光线', 'Light'], ['影调', 'Tone'], ['色彩', 'Color'], ['通透', 'Clarity']];
const fxEn = () => typeof getLang === 'function' && getLang() === 'en';
let fxCur = null, fxAnim = null, fxT0 = 0;

function renderFx() {
  const el = $('fxctl'), s = STEPS[step];
  if (!el || !s || !s.fx) return;
  const en = fxEn(), list = FX.filter(p => p.cat === s.fx);
  const btn = p => `<button type="button" data-fx="${p.id}" aria-pressed="${fxCur === p.id}">${en ? p.en : p.zh}</button>`;
  /* 效果多的一步（第 39 步 16 个）按 grp 分成几组，每组一行小标题，手机抽屉里不至于一大片按钮 */
  const rows = list.some(p => p.grp != null)
    ? FX_GRP.map((g, i) => `<p class="fxgrp">${g[en ? 1 : 0]}</p><div class="row fxbtns">${list.filter(p => p.grp === i).map(btn).join('')}</div>`).join('')
    : `<div class="row fxbtns">${list.map(btn).join('')}</div>`;
  el.innerHTML = `${rows}
    <p class="fxhow">${fxCur && list.some(p => p.id === fxCur) ? FX.find(p => p.id === fxCur).how[en ? 1 : 0] : (en ? 'Pick an effect: the lens, aperture and shutter move to its settings, and the viewfinder shows the result.' : '点一个效果：镜头、光圈、快门会自动调到对应设置，取景器里看结果。')}</p>
    <button type="button" class="fxreset">${en ? 'Back to plain view' : '恢复普通取景'}</button>`;
  el.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => applyFx(b.dataset.fx));
  el.querySelector('.fxreset').onclick = () => { fxClear(); renderFx(); };
}

function fxClear() {
  fxCur = null; fxAnim = null;
  const had = st.fx || st.pd || st.dark || (st.nf || 1) !== 1;
  st.fx = ''; st.pd = 0; st.dark = 0; st.nf = 1; st.stackDone = false;
  fx3dReset();
  if (had) rebuild();
}

/* 进入某一步：拍摄效果章显示本类按钮；离开这一章就把特效清掉，别影响前面各步的取景器 */
function fxStep(s) {
  if (!s.fx) { if (fxCur || st.fx) fxClear(); return; }
  if (fxCur && FX.find(p => p.id === fxCur).cat !== s.fx) fxClear();
  renderFx();
}

const nearest = (arr, v) => arr.reduce((b, x, i) => Math.abs(Math.log(x / v)) < Math.abs(Math.log(arr[b] / v)) ? i : b, 0);

function applyFx(id) {
  const P = FX.find(p => p.id === id);
  fxCur = id;
  if (+$('lens').value !== P.lens) selectLens(P.lens);
  fx3dReset();
  st.fx = P.fx || ''; st.dark = P.dark || 0; st.nf = P.nf || 1; st.stackDone = false; fxT0 = performance.now() / 1000 + 1;   // 参数动画 0.9 s 走完再开始特效动画
  const L = LENSES[P.lens], f = Math.min(L.f[L.f.length - 1], Math.max(L.f[0], P.f));
  const apT = Math.max(+$('ap').min, nearest(NS, P.N)), shT = nearest(TS, P.t);
  /* ISO：预设没写就按曝光自动挑最接近正确的一档 */
  const ev = k => Math.log2(TS[shT] * 250 * ISOS[k] / 100 * 4 / (NS[apT] * NS[apT])) - st.dark;
  const tgt = P.ev || 0, isoT = P.iso ? nearest(ISOS, P.iso) : ISOS.reduce((b, _, k) => Math.abs(ev(k) - tgt) < Math.abs(ev(b) - tgt) ? k : b, 0);
  const from = {f: +$('zo').value, ap: +$('ap').value, sh: +$('sh').value, iso: +$('iso').value, s: st.s, pd: st.pd || 0};
  const to = {f, ap: apT, sh: shT, iso: isoT, s: P.s, pd: P.pd || 0};
  const t0 = performance.now(), dur = 900;
  fxAnim = id;
  if (P.cam) { goal.p.set(...P.cam); goal.l.set(...P.look); tween = true; }   // 有 3D 动画的效果：镜头转到动画发生的地方
  const tick = now => {
    if (fxAnim !== id) return;
    const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k);
    $('zo').value = Math.round(from.f + (to.f - from.f) * e);
    $('ap').value = Math.round(from.ap + (to.ap - from.ap) * e);
    $('sh').value = Math.round(from.sh + (to.sh - from.sh) * e);
    $('iso').value = Math.round(from.iso + (to.iso - from.iso) * e);
    st.s = from.s * (to.s / from.s) ** e;
    st.pd = from.pd + (to.pd - from.pd) * e;
    rebuild();
    if (k < 1) requestAnimationFrame(tick); else fxAnim = null;
  };
  requestAnimationFrame(tick);
  renderFx();
}

/* ---------- 取景器后期：在 lens.js 的 drawVF 画完之后再加一层 ---------- */
const fxTmp = mkCanvas(W, HH), fxG = fxTmp.getContext('2d');
const drawVFBase = drawVF;
drawVF = function (t) {
  drawVFBase(t);
  const fx = st.fx;
  if (!fx || !('filter' in vg)) return;
  const cx = W / 2, cy = HH / 2;
  fxG.clearRect(0, 0, W, HH); fxG.drawImage(vf, 0, 0);
  const sharp = (x, y, w, h, a = 1) => { vg.save(); vg.globalAlpha = a; vg.beginPath(); vg.rect(x, y, w, h); vg.clip(); vg.drawImage(fxTmp, 0, 0); vg.restore(); };
  if (fx === 'tilt') {
    vg.filter = 'blur(3px) saturate(1.5)'; vg.drawImage(fxTmp, 0, 0); vg.filter = 'saturate(1.5) contrast(1.08)';
    [[.26, .3], [.33, .6], [.4, 1]].forEach(([y, a]) => sharp(0, HH * y, W, HH * (1 - 2 * y), a));   // 中间一条清楚带，边缘渐变
    vg.filter = 'none';
  } else if (fx === 'pan') {
    vg.globalAlpha = 1 / 8;
    for (let i = 0; i < 8; i++) vg.drawImage(fxTmp, (i - 3.5) * 4, 0);
    vg.globalAlpha = 1;
    const p = img(st.f, 3) / 3 * PX;                                  // 主体（人 + 小球）保持清楚
    sharp(cx - .3 * p, cy - .24 * p, .6 * p, .5 * p);
  } else if (fx === 'zoom') {
    vg.globalAlpha = .14;
    for (let i = 1; i <= 8; i++) { const k = 1 + i * .028; vg.drawImage(fxTmp, cx - cx * k, cy - cy * k, W * k, HH * k); }
    vg.globalAlpha = 1;
  } else if (fx === 'star') {
    const p = img(st.f, 8) / 8 * PX, b = LENS.b, n = b % 2 ? 2 * b : b;
    vg.globalCompositeOperation = 'lighter'; vg.lineCap = 'round';
    LIGHTS.forEach(l => {
      const lx = cx + l.X * p, ly = cy - .4 * p;
      vg.strokeStyle = l.c; vg.lineWidth = 1; vg.globalAlpha = .75;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI + .2, r = i % 2 ? 9 : 16; vg.beginPath(); vg.moveTo(lx, ly); vg.lineTo(lx + r * Math.cos(a), ly + r * Math.sin(a)); vg.stroke(); }
    });
    vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over';
  } else if (fx === 'trails') {
    const sky = vg.createLinearGradient(0, 0, 0, HH * .62);
    sky.addColorStop(0, 'rgba(4,8,22,.92)'); sky.addColorStop(1, 'rgba(4,8,22,.55)');
    vg.fillStyle = sky; vg.fillRect(0, 0, W, HH * .62);
    const px = W * .62, py = -HH * .35;                               // 北天极在画面上方
    vg.globalCompositeOperation = 'lighter'; vg.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const r = 60 + (i * 97 % 260), a0 = (i * 0.618 % 1) * 2 * Math.PI, c = ['#cfe0ff', '#ffe6c4', '#ffffff', '#ffd2b0'][i % 4];
      vg.strokeStyle = c; vg.globalAlpha = .35 + (i % 5) * .1;
      vg.beginPath(); vg.arc(px, py, r, a0, a0 + .55); vg.stroke();
    }
    vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over';
  } else if (fx === 'sil') {
    const g = vg.createLinearGradient(0, 0, 0, HH);                   // 逆光的暖色天空
    g.addColorStop(0, 'rgba(255,170,90,.35)'); g.addColorStop(1, 'rgba(255,120,60,.1)');
    vg.globalCompositeOperation = 'screen'; vg.fillStyle = g; vg.fillRect(0, 0, W, HH); vg.globalCompositeOperation = 'source-over';
  } else if (fx === 'hdr') {
    vg.filter = 'contrast(.8) saturate(1.2) brightness(1.06)'; vg.drawImage(fxTmp, 0, 0); vg.filter = 'none';
    vg.globalCompositeOperation = 'screen'; vg.globalAlpha = .18; vg.drawImage(fxTmp, 0, 0); vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over';
  }
};

/* ---------- 3D 特效层：星空穹顶、光绘光带、太阳移动、传感器微动、变焦来回、对焦平面扫描 ---------- */
const fx3d = new THREE.Group(); macro.add(fx3d);
const SUN0 = SUN.clone(), sunBall = macro.children.find(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.radius === .7 && o.position.distanceTo(SUN) < .01);
const sunLbl = labels.find(l => l.el.dataset.labelKey === '太阳');
const SUNC0 = sun.color.getHex(), SUNI0 = sun.intensity;
/* 星空：天极在场景上方偏北，星星按到天极的角距分布；trails 时每颗星画一段随时间变长的弧 */
const POLE = V(-12, 16, -14), NSTAR = 260;
const starPts = [], starGeo = new THREE.BufferGeometry();
for (let i = 0; i < NSTAR; i++) {
  const a = i * 2.39996, r = 4 + 22 * Math.sqrt((i * 0.618034) % 1), y = (i * 0.414213) % 1;
  starPts.push({a, r, y: -6 + 10 * y, s: .6 + (i % 7) / 7});
}
starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSTAR * 3), 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color: 0xe8f0ff, size: .16, sizeAttenuation: true, transparent: true, opacity: .95}));
const TRAILN = 24, trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSTAR * TRAILN * 6), 3));
const trails = new THREE.LineSegments(trailGeo, new THREE.LineBasicMaterial({color: 0xbcd2ff, transparent: true, opacity: .55}));
fx3d.add(stars, trails);
/* 天极坐标系：u、v 在垂直于天极轴的平面里，星星绕轴转 */
const SKYAX = V(.35, 1, -.45).normalize(), U1 = V(1, 0, 0).cross(SKYAX).normalize(), V1 = SKYAX.clone().cross(U1);
const starAt = (p, ang, out) => out.copy(POLE).addScaledVector(U1, Math.cos(p.a + ang) * p.r).addScaledVector(V1, Math.sin(p.a + ang) * p.r).addScaledVector(SKYAX, p.y);
/* 光绘：主体前面一条心形光带，曝光时间里一点点画出来 */
const heart = new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => {
  const t = i / 40 * 2 * Math.PI, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return V(sx(2.4), .55 + y * .045, x * .05);
}), true);
const wandGeo = new THREE.TubeGeometry(heart, 240, .045, 8, true);
const wand = new THREE.Mesh(wandGeo, new THREE.MeshBasicMaterial({color: 0xff5fa2}));
const wandGlow = new THREE.Mesh(wandGeo, new THREE.MeshBasicMaterial({color: 0xff9ccc, transparent: true, opacity: .25, depthWrite: false}));
wandGlow.scale.setScalar(1);
fx3d.add(wand, wandGlow);
const WANDN = wandGeo.index.count;
const tmpV = V();

function fx3dReset() {
  stars.visible = trails.visible = wand.visible = wandGlow.visible = false;
  sun.position.copy(SUN0); if (sunBall) sunBall.position.copy(SUN0); if (sunLbl) sunLbl.v.copy(SUN0).add(V(0, 1.1, 0));
  sun.color.setHex(SUNC0); sun.intensity = SUNI0;
  if (sunBall) { sunBall.scale.setScalar(1); sunBall.material.color.setHex(0xffd66b); }
  senG.position.set(0, 0, 0);
}
fx3dReset();

const setSun = (a, col, I) => {   // a：太阳高度角（弧度），绕场景在 x-y 平面里走一段弧
  const P = V(-18 + 24 * Math.cos(a), 24 * Math.sin(a) - 1, 9);
  sun.position.copy(P); if (sunBall) { sunBall.position.copy(P); sunBall.scale.setScalar(2.4); sunBall.material.color.setHex(col); } if (sunLbl) sunLbl.v.copy(P).add(V(0, 2.4, 0));   // 镜头拉远看太阳时放大，免得只剩几个像素
  sun.color.setHex(col); sun.intensity = I;
};
const lerpHex = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

/* 每帧：app.js 在 drawVF 之前调用 */
function fxFrame(t, dt) {
  const fx = st.fx; if (!fx) return;
  const e = Math.max(0, performance.now() / 1000 - fxT0);   // 参数动画走完后的秒数
  if (fx === 'trails' || fx === 'astro') {
    stars.visible = true; trails.visible = fx === 'trails';
    const pos = starGeo.attributes.position.array, tp = trailGeo.attributes.position.array, rot = e * .25, len = Math.min(1.4, e * .18);
    starPts.forEach((p, i) => {
      starAt(p, fx === 'astro' ? 0 : rot, tmpV).toArray(pos, i * 3);
      if (fx === 'trails') for (let k = 0; k < TRAILN; k++) {
        starAt(p, rot - len * k / TRAILN, tmpV).toArray(tp, (i * TRAILN + k) * 6);
        starAt(p, rot - len * (k + 1) / TRAILN, tmpV).toArray(tp, (i * TRAILN + k) * 6 + 3);
      }
    });
    starGeo.attributes.position.needsUpdate = true; trailGeo.attributes.position.needsUpdate = true;
    setSun(-.35, 0x2a3a6a, .12);
  }
  if (fx === 'paint') {
    wand.visible = wandGlow.visible = true;
    const k = (e % 6) / 4.5;                                      // 4.5 s 画完，停 1.5 s 再重画
    const n = Math.floor(Math.min(1, k) * WANDN / 3) * 3;
    wandGeo.setDrawRange(0, n);
    wandGlow.scale.setScalar(1 + .25 * Math.sin(t * 6) ** 2);
    setSun(-.3, 0x1a2440, .1);
  }
  if (fx === 'lapse') {                                           // 太阳 8 s 走一趟：日出 → 正午 → 日落 → 夜
    const k = (e % 10) / 8, a = Math.min(1, k) * Math.PI - .15, el = Math.sin(a);
    st.lapseEl = k > 1 ? -1 : el;
    setSun(k > 1 ? -.4 : a, el < .25 ? lerpHex(0xff8a3c, 0xfff0cc, Math.max(0, el) / .25) : 0xfff0cc, k > 1 ? .08 : Math.max(.15, 1.25 * Math.min(1, el * 2)));
  }
  if (fx === 'golden') setSun(.22, 0xff9a4a, 1.1);
  if (fx === 'blue') setSun(-.18, 0x5b7cff, .35);
  if (fx === 'flare' || fx === 'hood') setSun(.32, 0xfff4dd, 1.6);
  if (fx === 'superres') {                                        // 传感器按半个像素走一个小方块：右、下、左、上
    const q = Math.floor(e * 2.5) % 4, d = .09;   // 放大了看得见；真实位移是半个像素
    senG.position.set(0, [0, 0, d, d][q] - d / 2, [0, d, d, 0][q] - d / 2);
  }
  if (fx === 'zoom' && !fxAnim) {                                 // 爆炸变焦：曝光时转变焦环，3D 里变焦组来回走
    const L = LENS.f; $('zo').value = Math.round(L[0] + (L[1] - L[0]) * (.5 + .5 * Math.sin(e * 2.2))); rebuild();
  }
  if (fx === 'stack' && !fxAnim && !st.stackDone) {               // 景深合成：对焦从 1.2 m 扫到 8 m
    const k = Math.min(1, e / 2.6); st.s = 1.2 * (8 / 1.2) ** k; rebuild();
    if (k >= 1) { st.stackDone = true; st.s = 3; rebuild(); }
  }
}

/* 取景器第二批特效 */
let fishMap = null, fishOut = null, fishOut32 = null;
const drawVF1 = drawVF;
drawVF = function (t) {
  drawVF1(t);
  const fx = st.fx;
  if (!fx || !('filter' in vg)) return;
  const cx = W / 2, cy = HH / 2, e = Math.max(0, performance.now() / 1000 - fxT0);
  const tint = (c, a, mode = 'source-over') => { vg.globalCompositeOperation = mode; vg.globalAlpha = a; vg.fillStyle = c; vg.fillRect(0, 0, W, HH); vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over'; };
  const refilter = f => { fxG.clearRect(0, 0, W, HH); fxG.drawImage(vf, 0, 0); vg.filter = f; vg.drawImage(fxTmp, 0, 0); vg.filter = 'none'; };
  const vignette = (a, r0 = .35) => { const g = vg.createRadialGradient(cx, cy, W * r0, cx, cy, W * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); vg.fillStyle = g; vg.fillRect(0, 0, W, HH); };
  if (fx === 'highkey') { refilter('contrast(.78) brightness(1.08) saturate(.85)'); tint('#fff', .12, 'screen'); }
  else if (fx === 'lowkey') { refilter('contrast(1.25) saturate(.9)'); const g = vg.createRadialGradient(cx + 6, cy - 6, 8, cx, cy, W * .45); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.92)'); vg.fillStyle = g; vg.fillRect(0, 0, W, HH); }
  else if (fx === 'golden') { tint('#ff9a3c', .32, 'soft-light'); tint('#ffb066', .18, 'screen'); }
  else if (fx === 'blue') { tint('#0d1c55', .62, 'multiply'); tint('#2a4cff', .18, 'screen');
    const p = img(st.f, 8) / 8 * PX; vg.globalCompositeOperation = 'lighter';                    // 灯亮起来
    LIGHTS.forEach(l => { const g = vg.createRadialGradient(cx + l.X * p, cy - .4 * p, 0, cx + l.X * p, cy - .4 * p, 10); g.addColorStop(0, l.c); g.addColorStop(1, 'rgba(0,0,0,0)'); vg.fillStyle = g; vg.fillRect(0, 0, W, HH); });
    vg.globalCompositeOperation = 'source-over'; }
  else if (fx === 'warm') tint('#ff8a2a', .22, 'soft-light'), tint('#ffa040', .1, 'screen');
  else if (fx === 'cool') tint('#2a7bff', .26, 'soft-light'), tint('#6aa8ff', .08, 'screen');
  else if (fx === 'bw') refilter('grayscale(1) contrast(1.18)');
  else if (fx === 'film') { refilter('sepia(.28) contrast(.9) saturate(.9) brightness(1.04)'); tint('#1e2a3a', .1, 'lighten'); vignette(.45);
    vg.globalCompositeOperation = 'overlay'; vg.globalAlpha = .35; vg.drawImage(noise, -Math.random() * W, -Math.random() * HH); vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over'; }
  else if (fx === 'flare' || fx === 'hood') {                     // 太阳在左上角外，鬼影沿过中心的直线排开；加遮光罩时只剩左半边（没装的一侧）有
    if (fx === 'hood') { vg.save(); vg.beginPath(); vg.rect(0, 0, cx, HH); vg.clip(); }
    const sxp = W * .08, syp = HH * .06;
    vg.globalCompositeOperation = 'lighter';
    const g0 = vg.createRadialGradient(sxp, syp, 0, sxp, syp, 70); g0.addColorStop(0, 'rgba(255,245,220,.95)'); g0.addColorStop(1, 'rgba(255,200,120,0)'); vg.fillStyle = g0; vg.fillRect(0, 0, W, HH);
    [[.35, 9, '120,200,255'], [.6, 16, '140,255,170'], [1.15, 22, '255,150,90'], [1.4, 8, '200,140,255'], [1.7, 30, '255,220,120']].forEach(([k, r, c]) => {
      const x = sxp + (cx - sxp) * k * 1.2, y = syp + (cy - syp) * k * 1.2, g = vg.createRadialGradient(x, y, r * .2, x, y, r);
      g.addColorStop(0, `rgba(${c},.05)`); g.addColorStop(.8, `rgba(${c},.28)`); g.addColorStop(1, `rgba(${c},0)`); vg.fillStyle = g; vg.beginPath(); vg.arc(x, y, r, 0, 7); vg.fill();
    });
    tint('#ffe0b0', .08, 'screen'); vg.globalCompositeOperation = 'source-over';
    if (fx === 'hood') { vg.restore(); fxSplit(fxEn() ? ['No hood', 'With hood'] : ['没装遮光罩', '装上遮光罩']); }
  }
  else if (fx === 'uvghost') {                                    // 夜景路灯 + 平板滤镜：鬼影在每盏灯关于画面中心的对称点（滤镜和传感器之间反射两次）
    tint('#0a1028', .7, 'multiply');
    const p = img(st.f, 8) / 8 * PX; vg.globalCompositeOperation = 'lighter';
    LIGHTS.forEach(l => { const lx = cx + l.X * p, ly = cy - .4 * p;
      [[lx, ly, 12, 1], [2 * cx - lx, 2 * cy - ly, 8, .45]].forEach(([x, y, r, a]) => { const g = vg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, l.c); g.addColorStop(1, 'rgba(0,0,0,0)'); vg.globalAlpha = a; vg.fillStyle = g; vg.fillRect(x - r, y - r, 2 * r, 2 * r); }); });
    vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over';
    vg.strokeStyle = 'rgba(255,255,255,.35)'; vg.setLineDash([2, 4]); vg.beginPath(); vg.moveTo(cx - 5, cy); vg.lineTo(cx + 5, cy); vg.moveTo(cx, cy - 5); vg.lineTo(cx, cy + 5); vg.stroke(); vg.setLineDash([]);   // 画面中心：对称点
    const msg = fxEn() ? 'Flat filter: ghosts mirror the lights through the center' : '平板滤镜：鬼影和路灯关于画面中心对称';
    vg.font = '11px system-ui, sans-serif'; vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(6, 6, vg.measureText(msg).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(msg, 10, 18);
  }
  else if (fx === 'fisheye') {                                    // 桶形畸变：每个输出像素按半径反查源像素
    if (!fishMap) { fishMap = new Int32Array(W * HH); const R = Math.hypot(cx, cy) * .78;
      for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { const dx = (x - cx) / R, dy = (y - cy) / R, k = 1 + .5 * (dx * dx + dy * dy), sx2 = Math.round(cx + dx * k * R), sy2 = Math.round(cy + dy * k * R);
        fishMap[y * W + x] = sx2 >= 0 && sx2 < W && sy2 >= 0 && sy2 < HH ? sy2 * W + sx2 : -1; } }
    if (!fishOut) { fishOut = vg.createImageData(W, HH); fishOut32 = new Uint32Array(fishOut.data.buffer); }
    const src32 = new Uint32Array(vg.getImageData(0, 0, W, HH).data.buffer), BLACK = 0xff000000;   /* 一次拷整个像素（4 字节），比逐通道快几倍 */
    for (let i = 0; i < W * HH; i++) { const j = fishMap[i]; fishOut32[i] = j >= 0 ? src32[j] | BLACK : BLACK; }
    vg.putImageData(fishOut, 0, 0); vignette(.6, .42);
  }
  else if (fx === 'phi' || fx === 'spiral' || fx === 'diag' || fx === 'center') {   // 构图辅助线
    const ln = (pts, a = .75) => { vg.strokeStyle = `rgba(255,255,255,${a})`; vg.beginPath(); pts.forEach(([x, y], i) => i ? vg.lineTo(x, y) : vg.moveTo(x, y)); vg.stroke(); };
    vg.lineWidth = 1; vg.setLineDash([4, 4]);
    if (fx === 'phi') [.382, .618].forEach(k => { ln([[W * k, 0], [W * k, HH]]); ln([[0, HH * k], [W, HH * k]]); });
    else if (fx === 'diag') { ln([[0, 0], [W, HH]]); ln([[W, 0], [0, HH]]);   // 从另外两个角向对角线作垂线
      const foot = (px0, py0, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = ((px0 - ax) * dx + (py0 - ay) * dy) / (dx * dx + dy * dy); return [ax + t * dx, ay + t * dy]; };
      ln([[W, 0], foot(W, 0, 0, 0, W, HH)], .5); ln([[0, HH], foot(0, HH, 0, 0, W, HH)], .5); ln([[0, 0], foot(0, 0, W, 0, 0, HH)], .5); ln([[W, HH], foot(W, HH, W, 0, 0, HH)], .5); }
    else if (fx === 'center') { ln([[cx, 0], [cx, HH]]); ln([[0, cy], [W, cy]], .4); vg.setLineDash([]); vg.strokeStyle = 'rgba(255,255,255,.8)'; vg.beginPath(); vg.arc(cx, cy, 6, 0, 7); vg.stroke(); }
    else {                                                        // 黄金螺旋：每次从剩下的矩形切一个正方形（左、上、右、下轮流），画四分之一圆弧
      let w = W, h = W / 1.618, x = 0, y = (HH - h) / 2; vg.setLineDash([]); vg.strokeStyle = 'rgba(255,255,255,.3)';   // 画面是 3:2，先放一个真正的黄金矩形，切掉正方形后剩下的还是黄金矩形
      const arcs = [];
      for (let i = 0; i < 9; i++) { const sq = Math.min(w, h), d = i % 4;
        if (d === 0) { vg.strokeRect(x, y, sq, sq); arcs.push([x + sq, y + sq, sq, Math.PI, 1.5 * Math.PI]); x += sq; w -= sq; }
        else if (d === 1) { vg.strokeRect(x, y, sq, sq); arcs.push([x, y + sq, sq, 1.5 * Math.PI, 2 * Math.PI]); y += sq; h -= sq; }
        else if (d === 2) { vg.strokeRect(x + w - sq, y, sq, sq); arcs.push([x + w - sq, y, sq, 0, .5 * Math.PI]); w -= sq; }
        else { vg.strokeRect(x, y + h - sq, sq, sq); arcs.push([x + w, y + h - sq, sq, .5 * Math.PI, Math.PI]); h -= sq; } }
      vg.strokeStyle = 'rgba(255,214,102,.95)'; vg.lineWidth = 2; arcs.forEach(([ax, ay, r, a0, a1]) => { vg.beginPath(); vg.arc(ax, ay, r, a0, a1); vg.stroke(); });
    }
    vg.setLineDash([]); vg.lineWidth = 1;
  }
  else if (fx === 'pano') {                                       // 接缝处的重影：入瞳偏离转轴 e，转 θ，近 d1 远 d2 的错位角 ≈ e·θ·(1/d1 − 1/d2)
    const e = .1, th = 30 * Math.PI / 180, ang = e * th * (1 / 1.2 - 1 / 8), hfov = 2 * Math.atan(18 / st.f), d = ang / hfov * W, p = img(st.f, 1.2) / 1.2 * PX;
    vg.save(); vg.beginPath(); vg.rect(0, 0, cx, HH); vg.clip(); vg.globalAlpha = .5;
    vg.filter = `blur(${(st.coc[0] * PX / 2.4).toFixed(2)}px)`; vg.fillStyle = '#3fa55a';   // 只有近处的叶子错开（和 lens.js 里叶子的位置、模糊一样），远处的背景不动
    [[0, 0], [.04, -.05], [-.035, -.035], [.005, -.08]].forEach(([a, b]) => { vg.beginPath(); vg.arc(cx + (-.1 + a) * p - d, cy + (.08 + b) * p, .057 * p, 0, 7); vg.fill(); }); vg.filter = 'none';
    vg.restore();
    fxSplit(fxEn() ? ['About tripod screw: near ghost', 'About entrance pupil: clean'] : ['绕三脚架螺丝转：近处重影', '绕入瞳转：拼得干净']);
    const msg = fxEn() ? `Offset 10 cm · turn 30° · near 1.2 m / far 8 m: ${(ang * 180 / Math.PI).toFixed(1)}° shift` : `偏 10 cm · 转 30° · 近 1.2 m / 远 8 m：错位 ${(ang * 180 / Math.PI).toFixed(1)}°`;
    vg.font = '11px system-ui, sans-serif'; vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(6, HH - 24, vg.measureText(msg).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(msg, 10, HH - 12);
  }
  else if (fx === 'grid') {                                       // 三分线 + 交点；主体在右上交点附近
    vg.strokeStyle = 'rgba(255,255,255,.7)'; vg.lineWidth = 1; vg.setLineDash([4, 4]);
    [1, 2].forEach(k => { vg.beginPath(); vg.moveTo(W * k / 3, 0); vg.lineTo(W * k / 3, HH); vg.moveTo(0, HH * k / 3); vg.lineTo(W, HH * k / 3); vg.stroke(); });
    vg.setLineDash([]); vg.fillStyle = 'rgba(240,164,135,.95)';
    [[1, 1], [2, 1], [1, 2], [2, 2]].forEach(([i, j]) => { vg.beginPath(); vg.arc(W * i / 3, HH * j / 3, 3.5 + 1.5 * Math.sin(t * 3 + i + j), 0, 7); vg.fill(); });
  }
  else if (fx === 'superres') refilter('contrast(1.12) saturate(1.08)');
  else if (fx === 'paint' || fx === 'astro') {                    // 夜里：先压暗，再画光带或星空
    tint('#05070d', .78, 'multiply');
    if (fx === 'paint') {
      const k = Math.min(1, (e % 6) / 4.5), p = img(st.f, 2.4) / 2.4 * PX, n = Math.floor(k * 80);
      vg.globalCompositeOperation = 'lighter'; vg.lineCap = 'round'; vg.lineJoin = 'round';
      [[7, 'rgba(255,90,160,.25)'], [3, 'rgba(255,120,180,.8)'], [1.2, 'rgba(255,230,240,1)']].forEach(([w, c]) => {
        vg.strokeStyle = c; vg.lineWidth = w; vg.beginPath();
        for (let i = 0; i <= n; i++) { const a = i / 80 * 2 * Math.PI, X = 16 * Math.sin(a) ** 3, Y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); const x = cx + X * .011 * p, y = cy - .08 * p - Y * .01 * p; i ? vg.lineTo(x, y) : vg.moveTo(x, y); }
        vg.stroke(); });
      vg.globalCompositeOperation = 'source-over';
    } else {
      const sky = vg.createLinearGradient(0, 0, 0, HH * .6); sky.addColorStop(0, '#02040c'); sky.addColorStop(1, 'rgba(10,16,40,.6)');
      vg.fillStyle = sky; vg.fillRect(0, 0, W, HH * .6);
      vg.globalCompositeOperation = 'lighter';
      const mw = vg.createLinearGradient(W * .1, 0, W * .8, HH * .6); mw.addColorStop(0, 'rgba(0,0,0,0)'); mw.addColorStop(.5, 'rgba(150,160,210,.22)'); mw.addColorStop(1, 'rgba(0,0,0,0)');
      vg.fillStyle = mw; vg.fillRect(0, 0, W, HH * .6);
      for (let i = 0; i < 220; i++) { const x = (i * 97.3) % W, y = (i * 53.7) % (HH * .58), b = .4 + (i % 6) / 8; vg.fillStyle = `rgba(230,238,255,${b})`; vg.fillRect(x, y, i % 9 ? 1 : 1.6, i % 9 ? 1 : 1.6); }
      vg.globalCompositeOperation = 'source-over';
    }
  }
  else if (fx === 'lapse') {                                      // 跟着 3D 太阳的高度换天色
    const el = st.lapseEl ?? 1;
    if (el < 0) tint('#06102e', .78, 'multiply');
    else if (el < .3) { tint('#ff7a2a', .35 * (1 - el / .3), 'soft-light'); tint('#1a2350', .3 * (1 - el / .3), 'multiply'); }
  }
  else if (fx === 'stack' && !st.stackDone) {                     // 扫描中：画面上标出当前清楚的那一层
    vg.fillStyle = 'rgba(79,216,232,.85)'; vg.fillRect(0, HH - 4, W * Math.min(1, e / 2.6), 4);
  }
  else if (fx === 'haze' || fx === 'dehaze') {                    // 散射光是均匀的一层：黑位抬起、对比和饱和掉
    refilter('contrast(.62) saturate(.7) brightness(1.04)'); tint('#c9d3dd', .26, 'screen');
    if (fx === 'dehaze') { fxHalf(cx, 'contrast(1.12) saturate(1.12)'); fxSplit(fxEn() ? ['Original', 'Dehazed'] : ['原片', '去雾后']); }
  }
  else if (fx === 'cpl') {                                        // 偏蓝的天空压深，越往上越明显；转到 90° 又变回来（马吕斯定律 cos²）
    refilter('saturate(1.22) contrast(1.06)');
    const s = .5 + .5 * Math.cos(2 * CPLW * e), im = vg.getImageData(0, 0, W, HH), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const k = s * Math.min(1, Math.max(0, (d[i + 2] - d[i] - 40) / 110)) * (1 - .5 * i / 4 / W / HH);
      d[i] *= 1 - .5 * k; d[i + 1] *= 1 - .38 * k; d[i + 2] *= 1 - .12 * k;
    }
    vg.putImageData(im, 0, 0);
  }
  else if (fx === 'ettr') {                                       // 左半边：曝光不足、后期提亮，暗部噪声跟着放大
    vg.save(); vg.beginPath(); vg.rect(0, 0, cx, HH); vg.clip();
    vg.globalCompositeOperation = 'overlay'; vg.globalAlpha = .45; vg.drawImage(noise, -Math.random() * W, -Math.random() * HH);
    vg.restore();
    fxSplit(fxEn() ? ['Normal, brightened', 'ETTR, pulled back'] : ['正常曝光后提亮', '向右曝光后压回']);
  }
  else if (fx === 'nervous') {                                    // 背景里几根细树枝：左半边按环形点扩散（光斑亮边）糊开，一根线变两根；右半边按柔和的点扩散糊开
    brG.clearRect(0, 0, W, HH); brG.strokeStyle = '#2a2018'; brG.lineWidth = 1.6; brG.lineCap = 'round';
    BRANCH.forEach(l => { brG.beginPath(); l.forEach(([x, y], i) => i ? brG.lineTo(x * W, y * HH) : brG.moveTo(x * W, y * HH)); brG.stroke(); });
    const d = Math.max(2.5, st.coc[2] * PX * .35), p = img(st.f, 3) / 3 * PX;
    br2G.clearRect(0, 0, W, HH);
    br2G.save(); br2G.beginPath(); br2G.rect(0, 0, cx, HH); br2G.clip(); br2G.globalAlpha = .05;
    for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI; br2G.drawImage(brCv, d * Math.cos(a), d * Math.sin(a)); }
    br2G.restore();
    br2G.save(); br2G.beginPath(); br2G.rect(cx, 0, W - cx, HH); br2G.clip(); br2G.filter = `blur(${(d * .45).toFixed(1)}px)`; br2G.drawImage(brCv, 0, 0); br2G.restore();
    br2G.globalCompositeOperation = 'destination-out';            // 树枝在主体后面：把人挖掉
    br2G.beginPath(); br2G.arc(cx, cy - .12 * p, .085 * p, 0, 7); br2G.fill(); br2G.fillRect(cx - .105 * p, cy - .05 * p, .21 * p, .3 * p);
    br2G.globalCompositeOperation = 'source-over';
    vg.drawImage(br2Cv, 0, 0);
    fxSplit(fxEn() ? ['Nervous: bright rims', 'Smooth: bright centers'] : ['二线性：光斑亮边', '柔和：光斑亮心']);
  }
  else if (fx === 'split' || fx === 'rembrandt' || fx === 'butterfly' || fx === 'hard' || fx === 'soft') {   // 人像布光：主光从画面左边（蝴蝶光从正上方）来，在头上画明暗，硬光 / 柔光再加人投在背景上的影子
    const p = img(st.f, 3) / 3 * PX, hx = cx, hy = cy - .12 * p, r = .08 * p, en = fxEn(), D = 'rgba(25,14,8,';
    const face = fn => { vg.save(); vg.beginPath(); vg.arc(hx, hy, r, 0, 7); vg.clip(); fn(); vg.restore(); };
    const shade = (x0, soft, a) => { const g = vg.createLinearGradient(x0 - soft, 0, x0 + soft, 0); g.addColorStop(0, D + '0)'); g.addColorStop(1, D + a + ')'); vg.fillStyle = g; vg.fillRect(hx - r, hy - r, 2 * r, 2 * r); };
    if (fx === 'hard' || fx === 'soft') {                         // 影子投在背景上：硬光边缘利，柔光边缘虚；人挖掉，影子在人后面
      br2G.clearRect(0, 0, W, HH); br2G.filter = fx === 'soft' ? `blur(${(.025 * p).toFixed(1)}px)` : 'none'; br2G.fillStyle = 'rgba(15,10,6,.5)';
      br2G.beginPath(); br2G.arc(hx + .2 * p, hy + .03 * p, r, 0, 7); br2G.fill(); br2G.fillRect(cx + .1 * p, cy - .02 * p, .2 * p, .25 * p); br2G.filter = 'none';
      br2G.globalCompositeOperation = 'destination-out'; br2G.beginPath(); br2G.arc(hx, hy, r, 0, 7); br2G.fill(); br2G.fillRect(cx - .1 * p, cy - .05 * p, .2 * p, .25 * p); br2G.globalCompositeOperation = 'source-over';
      vg.drawImage(br2Cv, 0, 0);
    }
    face(() => {
      if (fx === 'split') shade(hx, .04 * r, .8);
      else if (fx === 'rembrandt') { shade(hx + .15 * r, .25 * r, .75); vg.fillStyle = 'rgba(242,211,177,.9)'; vg.beginPath(); vg.moveTo(hx + .2 * r, hy - .02 * r); vg.lineTo(hx + .6 * r, hy - .02 * r); vg.lineTo(hx + .28 * r, hy + .42 * r); vg.closePath(); vg.fill(); }
      else if (fx === 'butterfly') { vg.fillStyle = D + '.55)'; vg.beginPath(); vg.ellipse(hx, hy + .25 * r, .2 * r, .08 * r, 0, 0, 7); vg.fill();
        const g = vg.createLinearGradient(0, hy + .45 * r, 0, hy + r); g.addColorStop(0, D + '0)'); g.addColorStop(1, D + '.5)'); vg.fillStyle = g; vg.fillRect(hx - r, hy, 2 * r, r); }
      else shade(hx + .2 * r, fx === 'hard' ? .04 * r : .8 * r, .75);
      vg.fillStyle = 'rgba(40,25,18,.85)'; [-.35, .35].forEach(k => { vg.beginPath(); vg.arc(hx + k * r, hy - .12 * r, .07 * r, 0, 7); vg.fill(); });   // 两只眼睛，看得出脸的朝向
    });
    const msg = {split: en ? 'Split light · ratio ~8:1 (3 stops)' : '侧光 · 光比约 8:1（3 档）', rembrandt: en ? 'Rembrandt · ratio ~4:1 (2 stops)' : '伦勃朗光 · 光比约 4:1（2 档）', butterfly: en ? 'Butterfly · key light high in front' : '蝴蝶光 · 主光在正前上方',
      hard: en ? 'Hard: small, distant source' : '硬光：光源小而远', soft: en ? 'Soft: large, close source' : '柔光：光源大而近'}[fx];
    vg.font = '11px system-ui, sans-serif'; vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(6, 6, vg.measureText(msg).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(msg, 10, 18);
  }
  else if (fx === 'mixed') {                                      // 白平衡定在日光：左边钨丝灯照到的一侧发橙，往右过渡到窗光的中性
    const g = vg.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(255,150,60,.75)'); g.addColorStop(.6, 'rgba(255,150,60,0)');
    vg.globalCompositeOperation = 'multiply'; vg.fillStyle = g; vg.fillRect(0, 0, W, HH); vg.globalCompositeOperation = 'source-over';   // 压掉蓝绿分量 = 偏橙
    const msg = fxEn() ? 'WB set to daylight: lamp side turns orange' : '白平衡定在日光：灯光一侧发橙';
    vg.font = '11px system-ui, sans-serif'; vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(6, 6, vg.measureText(msg).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(msg, 10, 18);
  }
  else if (fx === 'graycard') {                                   // 画面里放一张 18% 灰卡；左半边自动白平衡被草地带偏成品红，右半边按灰卡定白
    const p = img(st.f, 3) / 3 * PX;
    vg.fillStyle = '#767676'; vg.fillRect(cx - .32 * p, cy - .02 * p, .1 * p, .13 * p); vg.fillRect(cx + .22 * p, cy - .02 * p, .1 * p, .13 * p);
    vg.save(); vg.beginPath(); vg.rect(0, 0, cx, HH); vg.clip(); vg.globalCompositeOperation = 'soft-light'; vg.fillStyle = 'rgba(255,60,220,.55)'; vg.fillRect(0, 0, cx, HH); vg.restore();
    fxSplit(fxEn() ? ['Auto WB: pulled by the grass', 'Gray card: neutral'] : ['自动白平衡：被草地带偏', '灰卡定白：中性']);
  }
  else if (fx === 'afs' || fx === 'afc' || fx === 'eyeaf') {      // 对焦框：单次对焦锁在画面中间，连续对焦 + 追踪跟着小球（略有延迟），眼部识别套在脸和眼睛上
    const p = img(st.f, 3) / 3 * PX, bx = cx + ballX(t) * p, by = cy + .1 * p, s = .07 * p, en = fxEn();
    afX = fx === 'afc' ? afX + (bx - afX) * .3 : cx;
    if (fx === 'eyeaf') { afBox(cx - .11 * p, cy - .23 * p, .22 * p, .22 * p, '#5fe08a'); afBox(cx + .015 * p, cy - .155 * p, .05 * p, .04 * p, '#5fe08a'); }
    else afBox(afX - s, by - s, 2 * s, 2 * s, fx === 'afc' || Math.abs(bx - cx) < s ? '#5fe08a' : 'rgba(255,255,255,.75)');
    const msg = {afs: en ? 'AF-S: locked, the box stays put' : 'AF-S：对上就锁定，框不跟', afc: en ? 'AF-C + tracking: the box follows' : 'AF-C + 追踪：框跟着走', eyeaf: en ? 'Eye AF: locked on the eye' : '眼部识别：锁在眼睛上'}[fx];
    vg.font = '11px system-ui, sans-serif'; vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(6, 6, vg.measureText(msg).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(msg, 10, 18);
  }
};
/* 左右对比：fxHalf 把 fxTmp（原图）按 filter 画到 x0 右边；fxSplit 画分界线和两个角标 */
const fxHalf = (x0, f) => { vg.save(); vg.beginPath(); vg.rect(x0, 0, W - x0, HH); vg.clip(); vg.filter = f; vg.drawImage(fxTmp, 0, 0); vg.filter = 'none'; vg.restore(); };
const fxSplit = ([a, b]) => {
  vg.fillStyle = 'rgba(255,255,255,.85)'; vg.fillRect(W / 2 - .5, 0, 1, HH); vg.font = '11px system-ui, sans-serif';
  [[a, 6], [b, W / 2 + 6]].forEach(([s, x]) => { vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(x, 6, vg.measureText(s).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(s, x + 4, 18); });
};
let afX = W / 2;
const afBox = (x, y, w, h, c) => { const k = Math.min(w, h) * .3; vg.strokeStyle = c; vg.lineWidth = 2;   // 只画四个角，像相机里的对焦框
  [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([X, Y, a, b]) => { vg.beginPath(); vg.moveTo(X + a * k, Y); vg.lineTo(X, Y); vg.lineTo(X, Y + b * k); vg.stroke(); }); };
const CPLW = .6;   // 偏振镜转速 rad/s，3D 和取景器共用
const brCv = mkCanvas(W, HH), brG = brCv.getContext('2d'), br2Cv = mkCanvas(W, HH), br2G = br2Cv.getContext('2d');   // 二线性焦外：清楚的树枝、糊开后的树枝
const BRANCH = [[[0, .2], [.2, .27], [.42, .22], [.62, .3], [.82, .23], [1, .29]], [[.28, .25], [.34, .08]], [[.68, .28], [.74, .1]], [[.12, .24], [.08, .1]]];

/* ---------- 第三批：闪光（cat flash）和视频（cat video） ---------- */
FX.push(
  {id:'fill', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', zh:'逆光补光', en:'Fill flash in backlight', lens:0, f:85, s:3, N:8, t:1/250, fx:'fill',
   how:['背景亮、人背光发暗：曝光按背景，闪光灯只把主体补亮（闪光补偿 −1 到 −2 档更自然）','Bright background, backlit subject: expose for the background and let the flash lift only the subject (−1 to −2 flash compensation looks natural)']},
  {id:'direct', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', zh:'夜里直闪', en:'Plain flash at night', lens:3, f:50, s:3, N:2.8, t:1/250, iso:400, dark:7, fx:'direct',
   how:['1/250 s、ISO 400：闪光把 3 m 的人照亮，但环境光只够 −6 档，背景全黑，「黑洞脸」','1/250 s, ISO 400: the flash lights the person at 3 m, but ambient is 6 stops under, so the background goes black']},
  {id:'slowsync', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', zh:'慢速同步', en:'Slow sync', lens:3, f:50, s:3, N:2.8, t:1/4, iso:400, dark:7, fx:'slowsync',
   how:['快门放慢到 1/4 s 让背景灯曝够，闪光那一下把人凝固：人和夜景都亮','Slow the shutter to 1/4 s so the background lights expose, while the flash freezes the person: both are bright']},
  {id:'front', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', zh:'前帘同步', en:'Front-curtain sync', lens:3, f:50, s:3, N:8, t:1/4, iso:100, dark:2, fx:'front',
   how:['快门一打开就闪：清楚的小球在起点，拖影在它前面，看起来像倒着走','Flash fires as the shutter opens: the sharp ball sits at the start and the trail runs ahead of it, so it looks like it moves backward']},
  {id:'rear', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', zh:'后帘同步', en:'Rear-curtain sync', lens:3, f:50, s:3, N:8, t:1/4, iso:100, dark:2, fx:'rear',
   how:['快门快关时才闪：拖影在后、清楚的小球在终点，运动方向读起来是对的','Flash fires just before the shutter closes: the trail is behind and the sharp ball at the end, so the motion reads right']},
  {id:'hss', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', zh:'高速同步', en:'High-speed sync', lens:0, f:85, s:3, N:2, t:1/4000, fx:'hss',
   how:['大太阳下 f/2 要 1/4000 s，超过闪光同步速度（约 1/200–1/250 s）：闪光灯改成连续快闪几十次，把走过的缝隙都照到，代价是有效功率掉一大截','f/2 in bright sun needs 1/4000 s, faster than X-sync (≈1/200–1/250 s): the flash pulses dozens of times to cover the moving slit, at the cost of most of its power']},
  {id:'split', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', lens:0, f:150, s:3, N:4, t:1/250, zh:'侧光', en:'Split light', fx:'split',
   how:['主光放在正侧面（90°），脸一半亮一半暗，光比约 8:1（3 档）；戏剧感强，适合低调和男性人像','Key light straight to the side (90°): half the face lit, half dark, a ratio around 8:1 (3 stops); dramatic, suits low-key and masculine portraits']},
  {id:'rembrandt', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', lens:0, f:150, s:3, N:4, t:1/250, zh:'伦勃朗光', en:'Rembrandt light', fx:'rembrandt',
   how:['主光在侧前上方约 45°，暗侧脸颊上留一个倒三角亮斑（不大于眼睛到鼻子的长度）；最经典的人像光，光比约 4:1（2 档）','Key light about 45° to the side and above: a small inverted triangle of light on the shadow cheek (no longer than eye to nose); the classic portrait light, a ratio around 4:1 (2 stops)']},
  {id:'butterfly', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', lens:0, f:150, s:3, N:4, t:1/250, zh:'蝴蝶光', en:'Butterfly light', fx:'butterfly',
   how:['主光在正前方偏上，鼻子下面一小块蝴蝶形影子，颧骨和下颌线被勾出来；美妆、时尚常用，下巴下面常加一块反光板把下颌的影子补亮','Key light straight ahead and above: a small butterfly-shaped shadow under the nose that sculpts cheekbones and jaw; common in beauty and fashion, often with a reflector under the chin to open up the jaw shadow']},
  {id:'hard', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', lens:0, f:150, s:3, N:4, t:1/250, zh:'硬光', en:'Hard light', fx:'hard',
   how:['光源小而远（裸闪光灯、正午太阳）：明暗交界和影子边缘都很利，皮肤纹理也被照得清楚','A small, distant source (bare flash, midday sun): crisp terminators and shadow edges, and skin texture shows clearly']},
  {id:'soft', cam:[-11, 8, 27], look:[-11, 1, 0], cat:'flash', lens:0, f:150, s:3, N:4, t:1/250, zh:'柔光', en:'Soft light', fx:'soft',
   how:['光源大而近（柔光箱、伞、阴天、北窗）：明暗慢慢过渡，影子边缘发虚。软硬看的是光源相对被摄体的大小，同一只柔光箱拿远了也会变硬','A large, close source (softbox, umbrella, overcast sky, north window): gradual transitions and fuzzy shadow edges. Softness depends on the source\'s size relative to the subject; the same softbox moved far away turns hard']},
  {id:'v180', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'180° 快门', en:'180° shutter', lens:0, f:85, s:3, N:8, t:1/60, fx:'v30',
   how:['30p 配 1/60 s（快门角 360° × 30 × 1/60 = 180°；24p 就配 1/50 s）：每帧一半时间在曝光，小球有一点自然的拖影','30p with 1/60 s (angle = 360° × 30 × 1/60 = 180°; 24p takes 1/50 s): each frame exposes half the time, so the ball has a little natural blur']},
  {id:'vfast', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'快门太快', en:'Shutter too fast', lens:0, f:85, s:3, N:2, t:1/1000, fx:'v30',
   how:['30p 配 1/1000 s（约 11°）：每帧都清楚，但帧和帧之间没有拖影，动作一顿一顿的，像定格动画','30p with 1/1000 s (≈11°): every frame is sharp but nothing bridges the frames, so motion stutters like stop-motion']},
  {id:'slomo', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'升格慢动作', en:'Slow motion', lens:0, f:85, s:3, N:4, t:1/250, fx:'v120',
   how:['120p 配 1/250 s 拍，按 30p 播：时间慢 4 倍，快门仍按 180° 规则跟着帧率提高','Shoot 120p at 1/250 s and play at 30p: time slows 4×, and the shutter still follows the 180° rule for the higher frame rate']},
  {id:'nond', cam:[-15, 3.5, 9], look:[-6, 0, 0], cat:'video', zh:'白天不加 ND', en:'Daylight, no ND', lens:0, f:85, s:3, N:2, t:1/60, iso:100, dark:-4, fx:'v30',
   how:['大太阳下要 f/2 的虚化、又要 1/60 s 守 180° 规则：ISO 已经最低，画面还是过曝约 6 档','f/2 for blur in bright sun and 1/60 s for the 180° rule: ISO is already at its lowest and the frame is still about 6 stops over']},
  {id:'nd', cam:[-15, 3.5, 9], look:[-6, 0, 0], cat:'video', zh:'加 ND64', en:'Add ND64', lens:0, f:85, s:3, N:2, t:1/60, iso:100, dark:2, fx:'vnd',
   how:['镜头前加 ND64（减 6 档）：光圈、快门都不用改，曝光回到正常；可变 ND 能边拍边调','Put an ND64 (−6 stops) on the lens: aperture and shutter stay put and exposure is back to normal; a variable ND can be adjusted while rolling']},
  {id:'vlog', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'Log 灰片', en:'Log footage', lens:0, f:85, s:3, N:4, t:1/60, fx:'vlog',
   how:['Log 曲线把十几档动态范围压进 10 bit：直接看发灰、饱和度低，但高光暗部都还在，留给调色','A log curve squeezes a dozen-plus stops into 10 bits: it looks flat and washed out, but highlights and shadows are kept for grading']},
  {id:'vlut', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'Log + LUT', en:'Log + LUT', lens:0, f:85, s:3, N:4, t:1/60, fx:'vlut',
   how:['套厂家的还原 LUT（如 S-Log3 → Rec.709）再调色：对比和颜色回来了，暗部和高光可以按需要拉','Apply the maker\'s LUT (e.g. S-Log3 → Rec.709) and grade: contrast and color return, and shadows and highlights can be pushed as needed']},
  {id:'vflk', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'频闪条纹', en:'Flicker banding', lens:0, f:85, s:3, N:2, t:1/250, dark:3, fx:'vflk',
   how:['50 Hz 电网下的 LED / 日光灯每秒亮暗 100 次；卷帘快门逐行曝光，快门 1/250 s 只截到半个闪烁周期，每行亮度不同，就出暗条纹，帧率和闪烁对不上时条纹还会滚动。拖快门看：越短条纹越深','On a 50 Hz grid, LED and fluorescent lights pulse 100 times a second; a rolling shutter exposes row by row, and at 1/250 s each row catches only part of a flicker cycle, so rows differ and dark bands appear, rolling when frame rate and flicker do not line up. Drag the shutter: shorter means deeper bands']},
  {id:'vflk60', cam:[3.2, 4.2, 6.5], look:[-.4, 1, 0], cat:'video', zh:'快门对上灯光', en:'Shutter matched to the lights', lens:0, f:85, s:3, N:4, t:1/60, dark:3, fx:'vflk60',
   how:['60 Hz 地区灯光每秒闪 120 次，1/60 s 正好包住两个完整周期，每行收到的光一样多，条纹消失。50 Hz 地区（中国、欧洲）要用 1/50 或 1/100 s，帧率用 25p / 50p','On a 60 Hz grid lights pulse 120 times a second; 1/60 s holds exactly two cycles, every row gets the same light and the bands vanish. On 50 Hz grids (China, Europe) use 1/50 or 1/100 s with 25p / 50p']},
);

/* 3D：机顶闪光灯 + 闪光脉冲；机身里的旋转快门盘（开口 = 快门角）；镜头前的 ND 镜 */
const flashG = new THREE.Group(), shutG = new THREE.Group(), ndG = new THREE.Group(); macro.add(flashG, shutG, ndG);
const flashHead = new THREE.Mesh(new THREE.BoxGeometry(.9, .75, 1.3), new THREE.MeshStandardMaterial({color: 0x23272e, roughness: .6}));
flashHead.position.set(.43, 3.05, -1.1); flashG.add(flashHead);
const flashLens = new THREE.Mesh(new THREE.PlaneGeometry(.62, 1.05), new THREE.MeshBasicMaterial({color: 0xdde6f0}));
flashLens.rotation.y = -Math.PI / 2; flashLens.position.set(-.03, 3.05, -1.1); flashG.add(flashLens);
const flashLight = new THREE.PointLight(0xf4f8ff, 0, 60, 2); flashLight.position.set(-.3, 3.05, -1.1); flashG.add(flashLight);
const flashPulse = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI), new THREE.MeshBasicMaterial({color: 0xe8f2ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide}));
flashPulse.position.copy(flashLight.position); flashG.add(flashPulse);
label(flashG, '闪光灯', V(.43, 3.9, -1.1));
const DISC_R = 1.7, discMat = new THREE.MeshStandardMaterial({color: 0xc9d2de, emissive: 0x3a4658, metalness: .4, roughness: .5, side: THREE.DoubleSide, transparent: true, opacity: .9});
const disc = new THREE.Mesh(new THREE.CircleGeometry(DISC_R, 48), discMat);
disc.rotation.y = Math.PI / 2; disc.position.set(-.38, 1.25, 0); shutG.add(disc);
label(shutG, '旋转快门', V(-.38, 3.1, 1.2));
const ndDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, .12, 48), new THREE.MeshStandardMaterial({color: 0x15171b, transparent: true, opacity: .72, roughness: .2, metalness: .3}));
ndDisc.rotation.z = Math.PI / 2; ndDisc.position.set(-8.95, 0, 0); ndG.add(ndDisc);
label(ndG, 'ND 减光镜', V(-8.95, 2.7, 0));
/* 偏振镜：比 ND 浅的灰玻璃，一道白刻线看得出在转；雾：人和背景之间几层半透明的散射光 */
const cplG = new THREE.Group(), cplSpin = new THREE.Group(), hazeG = new THREE.Group(); macro.add(cplG, hazeG); cplG.add(cplSpin);
cplSpin.position.set(-8.95, 0, 0);
const cplDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, .12, 48), new THREE.MeshStandardMaterial({color: 0x8a96a8, transparent: true, opacity: .5, roughness: .15, metalness: .4}));
cplDisc.rotation.z = Math.PI / 2; cplSpin.add(cplDisc);
const cplRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, .12, 12, 64), new THREE.MeshStandardMaterial({color: 0xc4ccd8, metalness: .7, roughness: .3}));
cplRing.rotation.y = Math.PI / 2; cplSpin.add(cplRing);
const cplMark = new THREE.Mesh(new THREE.BoxGeometry(.04, 1, .12), new THREE.MeshBasicMaterial({color: 0xffffff}));
cplMark.position.set(-.08, 1.55, 0); cplSpin.add(cplMark);
label(cplG, '偏振镜', V(-8.95, 2.7, 0));
const hazeCv = mkCanvas(64, 64), hazeCtx = hazeCv.getContext('2d'), hazeGrad = hazeCtx.createRadialGradient(32, 32, 4, 32, 32, 32);
hazeGrad.addColorStop(0, '#fff'); hazeGrad.addColorStop(1, 'rgba(255,255,255,0)'); hazeCtx.fillStyle = hazeGrad; hazeCtx.fillRect(0, 0, 64, 64);   // 边缘渐隐，看着像雾不像玻璃
const hazeMat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(hazeCv), color: 0xd8e0e8, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide});
[1.6, 2.4, 4, 6].forEach(d => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4 * K, 4.27 * K), hazeMat); m.rotation.y = Math.PI / 2; m.position.x = sx(d); m.raycast = () => {}; hazeG.add(m); });
flashG.visible = shutG.visible = ndG.visible = cplG.visible = hazeG.visible = false;
let discAng = -1;
const VFPS = {v30: [30, 1], vnd: [30, 1], vlog: [30, 1], vlut: [30, 1], v120: [120, 4], vflk: [30, 1], vflk60: [30, 1]};   // 拍摄帧率、慢放倍数（按 30p 播；快门档位是 1/60、1/250…，配 30p、120p 正好 180°）
const FLASH = {fill: 1, direct: 1, slowsync: 1, front: 1, rear: 1, hss: 1};
/* 闪光时刻：一个 2 s 周期里快门开 0.1–1.3 s；前帘在开头闪，后帘在结尾闪，高速同步整段连闪 */
const flashAt = (fx, ph) => fx === 'hss' ? ph > .1 && ph < 1.3 && ph % .08 < .03 ? 0 : -1 : ph - (fx === 'rear' ? 1.3 : .1);

/* 闪光灯、快门盘在各自那一步一直摆着（导语里的关键词点了要找得到）；ND 镜只在没选效果或选了「加 ND64」时装上 */
const fxVis = () => { const c = (STEPS[step] || {}).fx, fx = st.fx; flashG.visible = c === 'flash'; shutG.visible = c === 'video'; ndG.visible = c === 'video' && (!fx || fx === 'vnd'); cplG.visible = fx === 'cpl'; hazeG.visible = fx === 'haze' || fx === 'dehaze'; };
const fxStep0 = fxStep;
fxStep = function (s) { fxStep0(s); fxVis(); };
const fx3dReset0 = fx3dReset;
fx3dReset = function () { fx3dReset0(); flashLight.intensity = 0; flashPulse.material.opacity = 0; };
const fxFrame0 = fxFrame;
fxFrame = function (t, dt) {
  fxFrame0(t, dt);
  const fx = st.fx, e = Math.max(0, performance.now() / 1000 - fxT0);
  fxVis();
  if (cplG.visible) cplSpin.rotation.x = CPLW * e;
  if (FLASH[fx]) {
    const a = flashAt(fx, e % 2), on = a >= 0 && a < .35, k = on ? a / .35 : 1;
    flashLight.intensity = on ? 9 * (1 - k) ** 2 : 0;
    flashPulse.scale.setScalar(.3 + 22 * k); flashPulse.material.opacity = on ? .3 * (1 - k) : 0;   // 光往外走，越远越淡：照度 ∝ 1/r²
    flashLens.material.color.setHex(on && k < .3 ? 0xffffff : 0xb9c4d0);
  }
  if (shutG.visible) {
    const fps = (VFPS[fx] || [30])[0], ang = Math.min(2 * Math.PI, 2 * Math.PI * fps * st.t);   // 没选效果时按 30p 和当前快门画   // 快门角：每帧里开口占多少
    if (Math.abs(ang - discAng) > 1e-3) { disc.geometry.dispose(); disc.geometry = new THREE.CircleGeometry(DISC_R, 48, ang, 2 * Math.PI - ang); discAng = ang; }
    disc.rotation.x = -t * 2 * Math.PI * .5 * Math.sqrt(fps / 30);   // 真实是每秒 30 转，这里放慢到看得清
  }
};

/* 取景器：闪光把主体照亮、时序图；视频按帧率抽帧、快门角示意、Log / LUT */
const litCv = mkCanvas(W, HH), litG = litCv.getContext('2d');
const drawVF2 = drawVF;
drawVF = function (t) {
  const fx = st.fx, en = fxEn();
  if (VFPS[fx]) {
    const [fps, slow] = VFPS[fx], tp = Math.floor(t * 30) / 30;   // 播放按 30p 一帧帧跳
    drawVF2(tp / slow);
    if (!('filter' in vg)) return;
    if (fx === 'vflk' || fx === 'vflk60') {                     // 每行亮度 = 这一行曝光时间窗里灯光亮度的平均：光 ∝ 1 + m·cos(2πf·τ)，平均 = 1 + m·sinc(πft)·cos(2πf(s + t/2))
      const f = fx === 'vflk60' ? 120 : 100, T = st.t, m = .6, x = Math.PI * f * T, sc = Math.sin(x) / x, top = 1 + m * Math.abs(sc), tr = 1 / 60;   // tr：从第一行读到最后一行的时间
      for (let y = 0; y < HH; y += 2) { const s0 = tp + y / HH * tr, b = (1 + m * sc * Math.cos(2 * Math.PI * f * (s0 + T / 2))) / top;
        if (b < .995) { vg.fillStyle = `rgba(0,0,0,${(1 - b).toFixed(3)})`; vg.fillRect(0, y, W, 2); } }
      const msg = `${en ? 'Lights' : '灯光'} ${f} Hz · 1/${Math.round(1 / T)} s · ${en ? 'band depth' : '条纹深度'} ${Math.round(2 * m * Math.abs(sc) / top * 100)}%`;
      vg.font = '11px system-ui, sans-serif'; vg.fillStyle = 'rgba(0,0,0,.6)'; vg.fillRect(6, HH - 24, vg.measureText(msg).width + 8, 17); vg.fillStyle = '#fff'; vg.fillText(msg, 10, HH - 12);
    }
    if (fx === 'vlog' || fx === 'vlut') { fxG.clearRect(0, 0, W, HH); fxG.drawImage(vf, 0, 0);
      vg.filter = fx === 'vlog' ? 'contrast(.58) saturate(.5) brightness(1.18)' : 'contrast(1.12) saturate(1.15)'; vg.drawImage(fxTmp, 0, 0); vg.filter = 'none';
      if (fx === 'vlut') { vg.globalCompositeOperation = 'soft-light'; vg.globalAlpha = .18; vg.fillStyle = '#ff9a4a'; vg.fillRect(0, HH * .45, W, HH * .55); vg.fillStyle = '#1aa0b0'; vg.fillRect(0, 0, W, HH * .45); vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over'; } }
    const deg = Math.min(360, 360 * fps * st.t), x = W - 26, y = 24, ph = t * 2 * Math.PI * .5;
    vg.fillStyle = 'rgba(0,0,0,.55)'; vg.fillRect(W - 140, 6, 134, 36);
    vg.fillStyle = '#39404a'; vg.beginPath(); vg.arc(x, y, 14, 0, 7); vg.fill();
    vg.fillStyle = '#4fd8e8'; vg.beginPath(); vg.moveTo(x, y); vg.arc(x, y, 14, ph, ph + deg / 180 * Math.PI); vg.fill();
    vg.fillStyle = '#fff'; vg.font = '11px system-ui, sans-serif';
    vg.fillText(`${fps}p · 1/${Math.round(1 / st.t)} s`, W - 134, 20); vg.fillText(`${en ? 'angle' : '快门角'} ${Math.round(deg)}°${slow > 1 ? (en ? ` · ${slow}× slow` : ` · 慢 ${slow} 倍`) : ''}`, W - 134, 35);
    vg.beginPath(); vg.fillStyle = '#e5484d'; vg.arc(14, 14, 4, 0, 7); vg.fill(); vg.fillStyle = '#fff'; vg.fillText('REC', 22, 18);
    return;
  }
  if (!FLASH[fx] || !('filter' in vg)) return drawVF2(t);
  const g = st.gain, T = st.t, ph = performance.now() / 1000 % 2, cx = W / 2, cy = HH / 2, p = img(st.f, 3) / 3 * PX;
  /* 闪光那一刻的样子：曝光正常、时间极短（小球是清楚的），落在快门开 / 关的那一端 */
  st.gain = 1; st.t = 1e-4; drawVF2(fx === 'front' ? t - T / 2 : fx === 'rear' ? t + T / 2 : t);   // 拖影以 ballX(t) 为中心，起点 t − T/2、终点 t + T/2
  st.t = T; litG.globalCompositeOperation = 'source-over'; litG.clearRect(0, 0, W, HH); litG.drawImage(vf, 0, 0);
  const m = litG.createRadialGradient(cx, cy, p * .1, cx, cy, p * .36); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');   // 闪光只照得到近处：照度 ∝ 1/r²
  litG.globalCompositeOperation = 'destination-in'; litG.fillStyle = m; litG.fillRect(0, 0, W, HH); litG.globalCompositeOperation = 'source-over';
  st.gain = fx === 'fill' || fx === 'hss' ? g * .3 : g; drawVF2(t); st.gain = g;   // 逆光：按背景曝光，人是暗的
  if (fx === 'fill' || fx === 'hss') { const s = vg.createLinearGradient(0, 0, 0, HH); s.addColorStop(0, 'rgba(255,214,150,.75)'); s.addColorStop(1, 'rgba(255,160,90,.25)');
    vg.globalCompositeOperation = 'screen'; vg.fillStyle = s; vg.fillRect(0, 0, W, HH); }
  if (fx !== 'fill' && fx !== 'hss') {                           // 夜里：环境压成夜色，慢速同步时背景灯曝够了
    vg.globalCompositeOperation = 'multiply'; vg.fillStyle = fx === 'front' || fx === 'rear' ? 'rgba(40,52,100,.6)' : 'rgba(14,22,58,.75)'; vg.fillRect(0, 0, W, HH);
    if (fx === 'slowsync') { const q = img(st.f, 8) / 8 * PX; vg.globalCompositeOperation = 'lighter';
      LIGHTS.forEach(l => { const r = vg.createRadialGradient(cx + l.X * q, cy - .4 * q, 0, cx + l.X * q, cy - .4 * q, 12); r.addColorStop(0, l.c); r.addColorStop(1, 'rgba(0,0,0,0)'); vg.fillStyle = r; vg.fillRect(0, 0, W, HH); }); } }
  vg.globalCompositeOperation = 'lighten'; vg.drawImage(litCv, 0, 0); vg.globalCompositeOperation = 'source-over';
  /* 时序图：上面一行快门开着的时间，下面一行闪光；竖线是当前时刻 */
  const X0 = 10, X1 = 150, Y = HH - 40, tx = s => X0 + (X1 - X0) * s / 2;
  vg.fillStyle = 'rgba(0,0,0,.6)'; vg.fillRect(4, Y - 6, 196, 40);
  vg.fillStyle = '#fff'; vg.font = '10px system-ui, sans-serif'; vg.fillText(en ? 'shutter' : '快门', X1 + 6, Y + 8); vg.fillText(en ? 'flash' : '闪光', X1 + 6, Y + 26);
  vg.fillStyle = 'rgba(79,216,232,.85)';
  if (fx === 'hss') { const k = ((ph - .1) / 1.2), sx0 = tx(.1 + 1.2 * Math.max(0, Math.min(1, k)));   // 缝隙扫过
    vg.fillRect(tx(.1), Y + 4, tx(1.3) - tx(.1), 2); if (k > 0 && k < 1) vg.fillRect(sx0 - 5, Y, 10, 10); }
  else vg.fillRect(tx(.1), Y, tx(1.3) - tx(.1), 10);
  vg.fillStyle = '#ffe9a8';
  const spike = s => vg.fillRect(tx(s) - 1, Y + 16, 3, 14);
  if (fx === 'hss') for (let s = .1; s < 1.3; s += .08) spike(s); else spike(fx === 'rear' ? 1.27 : .1);
  vg.fillStyle = '#fff'; vg.fillRect(tx(ph), Y - 4, 1, 36);
};
