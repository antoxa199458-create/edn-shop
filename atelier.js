/* Локальная 3D-примерочная E.D.N.
   Кольцевые сечения описывают трикотаж, ворот, рукава и манжеты.
   Развёртка переда задана в координатах предметной фотографии 1254 × 1254. */
(()=>{
'use strict'
const get=s=>document.querySelector(s)
const stage=get('#garment'), studio=get('#studio'), viewer=get('.model-box')
const prefers=matchMedia('(prefers-reduced-motion: reduce)')
const looks=window.EDN_LOOKS
const media=key=>window.EDN_MEDIA?.[key]||('assets/'+key+'.webp')
const palette=get('#palette'),designs=[0,2,1,3],colors=window.EDNColors
const notes=[
 'Синие косы из пряжи, красные очки и пушистое сердце. На юбке — кружево.',
 'В волосах золотые звёзды. На сиреневой пачке поблёскивают пайетки, в руках — маленький единорог.',
 'Длинные светлые косы, узорный кокошник и алые сапожки. На юбке — двойная оборка.',
 'Ажурная корона, белые пряди до самых туфелек и складки голубого атласа. На лифе — сверкающая капля.'
]
const selected=id=>looks.find(v=>v.id===id&&v.variant===colors.get(id))
palette.innerHTML=`<div class="styles" role="group" aria-label="Модель">${designs.map(id=>{
 const v=selected(id)
 return `<button class="sample" data-model="${id}" title="${v.name}" aria-label="${v.kind} «${v.name}»">
   <img alt="" src="${media(v.asset)}" loading="lazy" draggable="false"></button>`
}).join('')}</div><div class="swatches" role="group" aria-label="Цвет"></div>`
const styleButtons=Array.from(palette.querySelectorAll('[data-model]'))
const swatches=palette.querySelector('.swatches')
const {PI,sin,cos,min,max,abs,exp}=Math
const TAU=2*PI
const saturate=x=>min(1,max(0,x))
const hermite=x=>x*x*(3-2*x)
const smooth=(a,b,x)=>hermite(saturate((x-a)/(b-a)))
const bell=(x,w)=>exp(-x*x/(w*w))
let targetColor=-1,controller=null,visible=false,started=false
let projectedWidth=''
function updateShadow(width){
  const value=width.toFixed(2)
  if(value===projectedWidth)return
  projectedWidth=value
  stage.style.setProperty('--extent',value)
}
function choose(index,notify=true){
  if(index===targetColor||!looks[index])return
  const p=looks[index]
  const changed=looks[targetColor]?.id!==p.id
  targetColor=index
  if(notify)colors.select(p.id,p.variant,'studio')
  for(const b of styleButtons){
    const active=+b.dataset.model===p.id
    b.setAttribute('aria-pressed',active)
    if(active)b.firstElementChild.src=media(p.asset)
  }
  if(changed){
    swatches.innerHTML=looks.filter(v=>v.id===p.id).sort((a,b)=>a.rank-b.rank).map(v=>
      `<button class="swatch" data-color="${v.index}" title="${v.color}" aria-label="${v.color}" style="--swatch:${v.hex}"></button>`).join('')
  }
  for(const b of swatches.children)b.setAttribute('aria-pressed',+b.dataset.color===index)
  studio.dataset.tone=p.tone
  studio.dataset.design=p.id
  studio.style.setProperty('--swatch',p.hex)
  get('#studio-name').textContent=p.name
  get('#studio-kind').textContent=p.kind
  get('#studio-note').textContent=notes[p.id]
  get('#color-name').textContent=p.color
  get('#studio-price').textContent=p.price
  const btn=get('#try-on')
  btn.dataset.buy=p.id
  btn.dataset.variant=p.variant
  btn.setAttribute('aria-label','Выбрать размер. '+p.kind+' «'+p.name+'», '+p.color.toLowerCase())
  stage.setAttribute('aria-label',p.kind+' «'+p.name+'», '+p.color.toLowerCase()+'. Вращайте мышью, пальцем или стрелками на клавиатуре.')
  if(!controller||!viewer.classList.contains('baked')){
    const pic=get('#garment .preview')
    pic.src=media(p.asset)
    pic.alt=p.color+' '+p.kind.toLowerCase()+' «'+p.name+'»'
  }
  controller?.color()
}
palette.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 choose(b.hasAttribute('data-model')?selected(+b.dataset.model).index:+b.dataset.color)
})
window.EDNStudio={choose}
choose(selected(0).index,false)

function fallback(){
  // Восемь ракурсов той же геометрии, если WebGL недоступен.
  viewer.classList.add('baked')
  stage.classList.remove('ready')
  const pic=get('#garment .preview')
  let angle=0, origin=0, step=0, zoomed=false
  const paint=()=>{
    angle=(angle+80)%8
    pic.src=media('model-'+targetColor+'-'+angle)
    pic.alt=looks[targetColor].color+' '+looks[targetColor].kind.toLowerCase()+' «'+looks[targetColor].name+'», ракурс '+(angle+1)
    stage.dataset.look=targetColor;updateShadow(.47+.53*abs(cos(angle*PI/4)))
  }
  const zoom=()=>{
    zoomed=!zoomed
    stage.classList.toggle('zoom',zoomed)
    const b=get('#enlarge')
    b.setAttribute('aria-pressed',String(zoomed))
    b.setAttribute('aria-label',zoomed?'Отдалить модель':'Приблизить модель')
    b.querySelector('use').setAttribute('href',zoomed?'#i-minus':'#i-zoom')
  }
  get('#enlarge').addEventListener('click',zoom)
  document.querySelectorAll('[data-turn]').forEach(b=>b.addEventListener('click',()=>{angle+=+b.dataset.turn;paint()}))
  stage.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','Enter',' '].includes(e.key))return
    e.preventDefault()
    if(e.key==='Home')angle=0
    else if(e.key==='Enter'||e.key===' ')zoom()
    else angle+=e.key==='ArrowRight'?1:-1
    paint()
  })
  pic.draggable=false
  stage.addEventListener('pointerdown',e=>{origin=e.clientX;step=angle;stage.setPointerCapture(e.pointerId)})
  stage.addEventListener('pointermove',e=>{
    if(!stage.hasPointerCapture(e.pointerId))return
    const a=step+Math.round((e.clientX-origin)*8/stage.offsetWidth)
    if((a+80)%8!==angle){angle=a;paint()}
  })
  controller={start(){},color(){angle=0;paint()}}
  paint()
}
let bundle
function sources(){
 if(window.EDN_MEDIA||window.EDN_KNIT||location.protocol!=='file:')return Promise.resolve()
 return bundle??=new Promise((ok,fail)=>{
   const tex=document.createElement('script')
   tex.src='assets/knit.js'
   tex.onload=ok;tex.onerror=fail
   document.head.appendChild(tex)
 })
}
async function init(){
 if(!window.THREE)return fallback()
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
 if(!context)return fallback()
 await sources()
 controller=await makeShirt(canvas,context)
 controller.start()
}
// Загружаем тяжёлую геометрию в паузе, не в середине пролистывания.
const scrolling=()=>document.documentElement.classList.contains('swiping')
let nearby=false
function prepare(){
 if(started||!nearby||scrolling())return
 started=true
 init().catch(err=>{console.warn('Примерочная:',err);fallback()})
}
new IntersectionObserver(([e])=>{
 nearby=e.isIntersecting
 if(nearby&&!started)requestAnimationFrame(prepare)
},{rootMargin:'700px 0px'}).observe(studio)
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 if(visible)controller?.start()
}).observe(studio)
document.addEventListener('visibilitychange',()=>controller?.start())
document.addEventListener('edn:rest',()=>{prepare();if(visible)controller?.start()})

// Изображения в системе координат выкройки. Поле по краю защищает
// контур при уменьшении текстур и при переходе между проекциями.
const N=1254,half=N/2
// Единая дуга втачивания проходит через перед, бок и спинку.
// На фотографиях одна и та же строчка лежит на разной высоте.
function armhole(x){
 const t=422-abs(x)
 return 295+.52*t+.00225*t*t
}
function shoulderBase(rgba,profile){
 for(let x=0;x<N;x++){
   const z=x-half,r=abs(z)
   const cover=profile?smooth(146,115,r):smooth(273,309,r)
   if(cover<=0)continue
   const y0=profile?301+.0037*z*z-.058*z:armhole(z)
   const band=profile?25:23
   const start=Math.floor(y0-band-10),end=Math.ceil(y0+band)
   for(let y=start;y<=end;y++){
     const mix=cover*smooth(start,start+12,y)*smooth(end,end-9,y)
     const t=(y-start)/(end-start),j=4*(y*N+x)
     const a=4*((start-4+Math.floor(t*4))*N+x),b=4*((end+Math.floor(t*4))*N+x)
     for(let k=0;k<3;k++){
       const value=rgba[a+k]*(1-t)+rgba[b+k]*t
       rgba[j+k]+=mix*(value-rgba[j+k])
     }
   }
 }
}
function clothTexture(T,image,aniso,ug,luna,profile){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 canvas.width=canvas.height=N
 ctx.drawImage(image,0,0,N,N)
 const rgba=ctx.getImageData(0,0,N,N).data
 const data=new Uint32Array(rgba.buffer),v=new Uint16Array(data.length)
 const limit=ug?238:180
 for(let y=0;y<N;y++){
   for(let x=0,i=y*N;x<N;x++,i++){
     if(y>205&&y<1062&&x>291&&x<946 || y>77&&y<140&&x>582&&x<671 || luna&&y>158&&y<=205&&abs(x-625)<79)continue
     const j=i*4
     if(luna && y>852){if(rgba[j+1]>238)v[i]=1024;continue}
     if(ug?rgba[j+2]>limit:rgba[j+1]>limit)v[i]=1024
   }
 }
 for(let i=N*3;i<data.length-N*3;i++){
   if(!v[i] && (v[i+3]===1024||v[i-3]===1024||v[i-3*N]===1024||v[i+3*N]===1024))v[i]=1023
 }
 for(let i=N+1;i<data.length;i++){
   if(!v[i])continue
   const j=v[i-1]<v[i-N]?i-1:i-N
   if(v[j]+1<v[i]){v[i]=v[j]+1;data[i]=data[j]}
 }
 for(let i=data.length-N-2;i>=0;i--){
   if(!v[i])continue
   const j=v[i+1]<v[i+N]?i+1:i+N
   if(v[j]+1<v[i]){v[i]=v[j]+1;data[i]=data[j]}
 }
 if(!luna)shoulderBase(rgba,profile)
 const tex=new T.DataTexture(new Uint8Array(rgba.buffer),N,N)
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.anisotropy=aniso
 tex.needsUpdate=true
 return tex
}

// Привязка рельефа к деталям вязки. Все расцветки каждого фасона используют
// маску по розовой ткани, чтобы контур прядей читался и на ванильном фоне.
function field(img,design){
 const n=half
 const buf=document.createElement('canvas')
 buf.width=buf.height=n
 const ctx=buf.getContext('2d',{willReadFrequently:true})
 function pixels(blur){
   ctx.filter=blur?'blur('+blur+'px)':'none'
   ctx.drawImage(img,0,0,n,n)
   return ctx.getImageData(0,0,n,n).data
 }
 const raw=pixels(0),smoothCloth=pixels(3),highPass=pixels(14)
 const h=new Float32Array(n*n),rim=new Float32Array(n*n)
 const tmp=new Float32Array(h.length)
 for(let row=8;row<n-6;row++)for(let col=10;col<n-10;col++){
   const i=row*n+col,j=i*4
   const x=abs(col*2-627),y=row*2
   const r=raw[j],g=raw[j+1],b=raw[j+2]
   const tone=smoothCloth[j+1]-highPass[j+1]
   if(g<200)rim[i]=max(-8,min(7,tone*.36))+.04*(g-smoothCloth[j+1])
   if(!design||y<166||y>1050||x>311)continue
   if(design===4){
     // Ажур короны, лицо и руки закреплены на основе. У камня свой рельеф.
     if(y<288&&x<72&&g>122)h[i]=24+6*bell(x,32)
     else if(y>=270&&y<380&&x<85)h[i]=15+13*bell(x,47)*bell(y-326,55)
     else if(y>=379&&y<514&&x<53)h[i]=14+12*bell(x,38)+9*bell(y-451,21)*bell(x,16)
     else if(y>386&&y<538&&x<123&&g>b-3)h[i]=7
     else if(y>=510&&y<793&&x<47)h[i]=y<724?7:13
     continue
   }
   if(y<202)continue
   if(design===3){
     if(y>230&&y<379&&x<87)h[i]=17+12*bell(x,48)*bell(y-326,53)
     else if(y>380&&y<464&&x<76)h[i]=19+6*bell(x,42)
     else if(y>464&&y<794&&x<42)h[i]=10
     continue
   }
   if(design===1){
     const blue=b>r*1.03 && b>g*1.16
     const red=b<.32*r && g<.37*r
     if(blue)h[i]=22+9*bell(x-abs(y*.15+58),61)+(b-75)*.038
     else if(y<340&&red)h[i]=36
     else if(x<85&&y<456&&y>314)h[i]=9+18*bell(x,64)*bell(y-376,65)
     else if(y>425&&y<589&&x<104&&red)h[i]=26+15*bell(y-501,68)
     else if(y>481&&y<624&&x>76&&x<177&&g>b+6&&r>102)h[i]=18+4*bell(x-118,37)
     else if(y>530&&y<693&&x<181&&(g>r*.57||b<r*.42||r<92))h[i]=19+(y-530)*.115+3*cos(x*.12)
     else if(y>758&&x<70&&r<140)h[i]=17
     else if(y>672&&y<795&&x<77&&g>b-.03)h[i]=7
   }else if((g>b-8 || b<r*.42 || r<92) && x<269&&y>208){
     const hair=x>max(78,min(137,(y-320)*.46+85))&&y>275
     if(hair)h[i]=21+10*bell(x-186,56)+(g-150)*.038
     else if(y<=370)h[i]=28+5*bell(x,65)
     else if(y<460)h[i]=14+13*bell(x,53)*bell(y-391,49)
     else if(y<604)h[i]=x<60?20:9
     else if(y<756)h[i]=25+(y-603)*.14+3*cos(x*.11)
     else if(y<1004&&x<68)h[i]=y<785?7:16
   }
   // Подол лежит поверх ног. Сглаживаем переход до кромки юбки,
   // чтобы край кружева при повороте не тянул за собой ноги.
   const trim=design===1?661:735
   const boots=smooth(101,65,x)*smooth(trim-98,trim-15,y)*smooth(1030,992,y)
   const head=smooth(89,57,x)*smooth(286,342,y)*smooth(474,410,y)
   h[i]+=boots*(16-h[i])
   h[i]+=head*(20+5*bell(x,64)*bell(y-380,68)-h[i])
   if(design===1){
     const specs=smooth(119,87,x)*smooth(214,246,y)*smooth(344,291,y)
     h[i]+=specs*(33-h[i])
   }
 }
 function blur(from,to,step,w){
   for(let j=12;j<n-12;j++)for(let i=12;i<n-12;i++){
     const off=j*n+i
     let s=0
     for(let k=-w;k<=w;k++)s+=from[off+step*k]
     to[off]=s/(w*2+1)
   }
 }
 for(const v of (design?[4,3,3]:[])){
   blur(h,tmp,1,v);blur(tmp,h,n,v)
 }
 blur(rim,tmp,1,3);blur(tmp,rim,n,3)
 function at(map,x,y){
   const u=x*.5,v=y*.5,i=u|0,j=v|0,idx=j*n+i
   const a=u-i,b=v-j
   return (1-b)*((1-a)*map[idx]+a*map[idx+1])+b*((1-a)*map[idx+n]+a*map[idx+n+1])
 }
 return {drape:(x,y)=>at(rim,x,y),ornament:(x,y)=>at(h,x,y)}
}

// Сечения сняты по силуэту спереди и в профиль.
// Полуширина, уровень переда, плеча, спинки, глубина и смещение оси.
const bodyRows=[
 [144,161,46,66,96,0],[143,151,37,55,96,0],[145,146,33,51,97,0],
 [148,144,32,50,100,0],[151,144,32,50,102,0],[154,146,34,52,103,0],
 [161,155,40,60,106,0],[174,172,49,77,112,0],[187,187,56,89,116,0],
 [190,192,57,95,115,0],[193,197,58,98,115,0],[196,200,60,101,119,0],
 [234,220,79,123,128,0],[275,239,100,149,136,0],[307,258,120,168,141,0],
 [336,278,145,192,148,0],[353,296,171,222,154,0],[367,318,202,256,158,0],
 [370,338,248,298,161,0],[349,370,310,340,159,-2],[318,405,381,391,155,-2],
 [307,450,439,444,157,-2],[310,525,526,524,163,-3],[319,625,622,629,173,-6],
 [330,734,728,735,183,-9],[341,824,822,829,194,-11],[353,938,935,940,208,-13],
 [357,992,986,994,214,-15],[358,1024,1027,1029,216,-16],
 [356,1050,1051,1049,215,-16],[352,1071,1070,1073,211,-16],
 [346,1087,1085,1087,205,-14],[341,1097,1098,1097,199,-14],
 [340,1103,1101,1103,199,-14],[335,1110,1111,1111,197,-14],
 [325,1134,1136,1135,193,-14],[320,1167,1169,1171,192,-14],
 [318,1207,1211,1214,192,-14],[317,1210,1214,1216,191,-14],
 [314,1213,1216,1218,189,-14],
 [310,1211,1215,1217,185,-14],[309,1194,1201,1202,184,-14]
]
// Рукава. Ширина с внешней и внутренней стороны по отдельности для
// левой и правой руки, глубина и естественный изгиб вперёд.
const armRows=[
 [257,126,230,257,230,18,0],[302,145,202,302,202,54,0],
 [345,166,200,344,200,77,0],[369,190,204,363,204,91,0],
 [390,230,212,382,212,103,0],[406,260,218,397,218,109,0],
 [418,287,223,411,223,111,0],[425,298,228,417,228,114,0],
 [428,310,230,422,230,113,0],[438,340,237,433,237,112,0],
 [450,380,249,444,249,113,0],[462,420,260,455,260,116,1],
 [486,500,284,474,276,121,5],[508,580,298,499,290,123,10],
 [529,660,311,520,300,119,14],[551,730,324,534,308,113,18],
 [558,770,332,542,317,110,24],[560,809,337,546,320,111,29],
 [555,845,344,552,325,101,32],[562,870,352,558,329,109,30],
 [567,890,359,564,333,108,32],[571,910,368,569,338,105,34],
 [574,941,377,572,343,102,37],[575,962,378,570,348,97,35],
 [576,980,377,569,350,104,39],[578,1010,382,570,357,109,39],
 [578,1030,384,572,359,103,39],[576,1060,390,566,361,98,38],
 [574,1070,392,564,361,95,37],[570,1085,392,557,364,91,35],
 [561,1095,399,548,372,82,35],[554,1110,407,535,381,77,34],
 [552,1125,411,531,383,73,34],[551,1150,415,528,384,71,34],
 [551,1185,417,527,384,70,34],[552,1203,418,528,384,71,34],
 [551,1208,419,527,385,70,34],[550,1211,420,526,386,69,34],
 [548,1213,422,524,388,67,34],[545,1213,424,521,391,64,34],
 [543,1211,427,519,394,62,34],[542,1207,428,518,395,61,34],
 [541,1170,429,517,396,60,34],[540,1126,430,516,397,59,34]
]

function loft(T,rows,cols,patch){
 const position=[],attrs=[],idx=[]
 let ring=0
 for(let r=0;r<rows.length;r++){
  const p=rows[max(0,r-1)],a=rows[r],b=rows[min(rows.length-1,r+1)],q=rows[min(rows.length-1,r+2)]
  const num=r===rows.length-1?1:max(2,Math.ceil((b[1]-a[1])/(cols>400?3.5:5.2)))
  for(let k=0;k<num;k++){
    const t=k/num
    const v=a.map((m,i)=>{
      if(i===a.length-1)return m+(b[i]-m)*hermite(t)
      // Ограниченная интерполяция сохраняет перегибы швов.
      const d=b[i]-m, d0=(m-p[i])*d>0?2*d*(m-p[i])/(b[i]-p[i]):0
      const d1=(q[i]-b[i])*d>0?2*d*(q[i]-b[i])/(q[i]-m):0
      return m+d*hermite(t)+t*(1-t)*((1-t)*d0-t*d1)
    })
    for(let i=0;i<cols;i++){
      const angle=TAU*i/cols
      const [x,y,z,front,profile,u,ao,high,texX]=patch(v,angle)
      position.push(x/100,(625-y)/100,z/100)
      attrs.push(front,profile,u,ao,high,texX)
      if(ring>0){
        const l=(ring-1)*cols+i,o=(ring-1)*cols+(i+1)%cols
        idx.push(l,l+cols,o,l+cols,o+cols,o)
      }
    }
    ring++
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
 const b=new T.InterleavedBuffer(new Float32Array(attrs),6)
 geo.setAttribute('cloth',new T.InterleavedBufferAttribute(b,4,0))
 geo.setAttribute('detail',new T.InterleavedBufferAttribute(b,2,4))
 geo.setIndex(idx);geo.computeVertexNormals()
 return geo
}

// Маски швейных деталей в развёртке переда. R и G задают свободные
// контуры пряжи и юбки. В B хранится мягкая тень пряжи, в A —
// тень юбки у Василисы и Луны или фон за прядями Рокси.
function pieces(T,img,id,cream){
 const size=N, n=size*size, paper=document.createElement('canvas')
 paper.width=paper.height=size
 const ctx=paper.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0,size,size)
 const raw=ctx.getImageData(0,0,size,size).data
 const pixels=new Uint8Array(4*n),work=new Uint8Array(2*n)
 const roxy=id===0,snow=id===3,luna=id===1||snow
 const hem=roxy?678:luna?608:cream?739:755
 for(let y=286;y<1056;y++)for(let col=304;col<941;col++){
   const j=4*(y*size+col)
   const r=raw[j],g=raw[j+1],b=raw[j+2]
   const x=col-(roxy?623:luna?620:627),a=abs(x)
   let hair=0,skirt=0
   if(roxy){
     // Синяя пряжа. Не захватываем ни глаза, ни сапожки.
     if(a>62 && y<973){
       const chroma=b-max(r,g)
       const ink=smooth(3,18,chroma)*smooth(12,37,b)
       const frame=smooth(59,76,a)*smooth(302,281,a-15*smooth(716,889,y))
       hair=ink*frame
     }
     if(y>524&&y<690&&a<169){
       const hemline=677-.00164*x*x
       const edge=min(154,58+(y-530)*.95)
       const lace=smooth(52,119,g)*smooth(-3,8,g-b+4)
       const print=smooth(-2,14,g-b+4)*smooth(5,45,g)
       skirt=smooth(523,568,y)*smooth(hemline+16,hemline+5,y)*smooth(edge+7,edge-3,a)*
         max(lace,print, smooth(hemline,hemline-17,y)*smooth(edge,edge-17,a))
       if(y>654&&a<75)skirt*=smooth(-30,0,g-b)
       if(y>643&&a<72 && r-b>43 && r-g>19 && r>133)skirt=0
       if(y<624&&a>104&&r>g+40&&g>b+14&&r>105)skirt=0
       if(y<591&&a<108&&r>g*3.0&&r>b*3.5)skirt=0
     }
   }else if(snow){
     // У белых нитей и голубого атласа разные края и точки крепления.
     // Исключаем персиковый тон рук и не отделяем блики на складках от атласа.
     const root=smooth(292,358,y),fall=smooth(327,741,y)
     const inner=61+39*smooth(322,490,y)-5*fall
     const outer=152+53*fall
     const wool=smooth(92,163,g)*smooth(-46,-7,r-b)*smooth(-42,-5,r-g)*smooth(65,32,r-b)
     hair=root*smooth(inner-5,inner+4,a)*smooth(outer+12,outer,a)*wool*smooth(797,776,y)
     if(y>479&&y<639){
       const edge=min(109,52+.61*(y-502))
       const hemline=629-.0021*x*x
       const inside=smooth(edge+5,edge-8,a)*smooth(hemline+2,hemline-4,y)
       const satin=smooth(2,27,b-r)*smooth(56,104,g)
       skirt=smooth(492,516,y)*smooth(edge+9,edge+2,a)*smooth(hemline+6,hemline+1,y)*max(satin,inside)
       hair*=1-inside
     }
   }else if(!luna){
     const root=smooth(296,380,y)
     const start=cream?583:601
     const edge=min(142,57+(y-start)*.77)
     if(y>start-14&&y<hem+8&&a<148){
       const line=hem+2-.00205*x*x
       const red=smooth(67,110,r)*smooth(44,14,g)*smooth(68,29,b)
       const white=cream?smooth(8,28,b-g+20)*smooth(80,140,b):smooth(-19,0,g-b+12)*smooth(80,146,g)
       const waist=smooth(start-12,start+11,y)
       skirt=waist*smooth(edge+10,edge-2,a)*smooth(line+11,line,y)*
        max(red,white,smooth(line-1,line-14,y)*smooth(edge,edge-19,a))
       if(y>hem-16)skirt*=red
     }
     if(cream){
       // Верхние, нижние и боковые границы светлых прядей на кремовой ткани.
       const basis=1-smooth(370,586,y),d=smooth(681,973,y)
       const inner=139-66*basis-28*d+(x<0?4:-4)
       const outer=221-82*basis+22*d
       const tip=(x>0?990:997)-.005*(a-155)*(a-155)+4*sin(.21*a)
       hair=root*smooth(inner-5,inner+10,a)*smooth(outer+9,outer-11,a)*smooth(tip+9,tip-13,y)
       if(y<619&&y>410&&a<148&&r-g>64)hair=0
     }else{
       hair=root*smooth(74,95,a)*smooth(-10,22,g-b)*smooth(90,127,g)
       if(y<640&&y>430&&a<148&&r-g>27)hair*=smooth(123,143,a)*smooth(130,166,g)
       if(y<628&&a<144&&g<156)hair=0
     }
   }else{
     const side=x>0?1:-1
     const top=side>0?385:393
     const spread=smooth(top,608,y)
     const inner=side>0?67+28*spread-33*smooth(643,800,y):70+23*spread
     const outer=side>0?111+51*spread+28*smooth(572,801,y):118+48*spread+30*smooth(571,761,y)
     const thread=max(smooth(-72,-32,b-r),smooth(85,123,g))
     hair=smooth(302,370,y)*smooth(inner-9,inner+6,a)*smooth(outer+10,outer-4,a)*smooth(side>0?813:774,side>0?791:752,y)*thread
     if(y>421&&y<615){
       const limit=min(105,60+(y-424)*.66)
       const edge=604-.0021*x*x+5*sin(x*.103)
       skirt=smooth(425,475,y)*smooth(limit+10,limit-3,a)*smooth(edge+6,edge-7,y)
       if(y>574&&a<54&&g>b+10)skirt=0
     }
   }
   hair*=smooth(291,381,y)
   pixels[j]=Math.round(255*hair)
   pixels[j+1]=Math.round(255*skirt*(1-hair))
 }
 // Два прохода с накопительными суммами. Ореол меняется вместе с движением.
 for(const radius of [10,8]){
   const k=1/(2*radius+1),off=radius===10?0:2
   for(let y=239;y<1100;y++){
     let a=0,b=0
     for(let x=255,j=4*(y*size+x);x<995;x++,j+=4){
       const q=j+off+4*radius,r=j+off-4*(radius+1)
       a+=pixels[q]-pixels[r];b+=pixels[q+1]-pixels[r+1]
       work[j/2]=Math.round(a*k);work[j/2+1]=Math.round(b*k)
     }
   }
   for(let x=255;x<995;x++){
     let a=0,b=0
     for(let y=239,j=4*(y*size+x);y<1100;y++,j+=4*size){
       const q=j/2+2*radius*size,r=j/2-2*(radius+1)*size
       a+=work[q]-work[r];b+=work[q+1]-work[r+1]
       pixels[j+2]=Math.round(a*k);pixels[j+3]=Math.round(b*k)
     }
   }
 }
 // Для Рокси канал A хранит фон, видимый между руками и пряжей.
 // Разметка одинакова у трёх тканей, берём её с контрастного розового образца.
 if(roxy)for(let y=298;y<974;y++)for(let x=307;x<942;x++){
   const j=4*(y*N+x)
   const r=raw[j],g=raw[j+1],b=raw[j+2],a=abs(x-623)
   const chroma=b-max(r,g)
   if(pixels[j+2]>143&&chroma>2&&b>10)pixels[j]=255
   if(x>623&&y>454&&y<551){
     const gap=smooth(454,476,y)*smooth(551,527,y)
     pixels[j]*=1-gap*smooth(122,112,a)
   }
   const face=smooth(69,60,a)*smooth(409,389,y)
   const warmth=max(smooth(-17,5,g-b),smooth(.57,.30,b/(r+3)))
   const arm=smooth(-4,12,g-b)*smooth(8,28,r-g)*smooth(622,610,y)*smooth(102,131,a)
   let retain=max(face,warmth*(1-smooth(541,602,y)),arm)
   const edge=81+19*smooth(430,474,y)+79*smooth(491,610,y)
   if(y<610)retain*=smooth(edge+7,edge-4,a)
   if(y>532&&y<624&&a<95)retain=max(retain,smooth(619,596,y))
   if(y>659&&a<93)retain=max(retain,smooth(664,682,y))
   const cover=smooth(321,388,y)*smooth(911,790,y)*smooth(273,203,a)
   pixels[j+3]=Math.round(255*cover*(1-retain))
 }
 const tex=new T.DataTexture(pixels,size,size)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Части аппликации имеют общую выкройку с передом. Для свободных слоёв
// оставляем только треугольники в их пределах и строим собственный рельеф.
function overlay(T,base,part,design){
 const geo=new T.BufferGeometry(),indices=[],pos=base.getAttribute('position')
 for(const [name,value] of Object.entries(base.attributes))geo.setAttribute(name,value)
 const idx=base.getIndex().array
 const xmax=part===2?3.23:1.75,ymax=part===2?3.5:2.26,ymin=part===2?-4.42:-1.55
 for(let k=0;k<idx.length;k+=3){
   const i=idx[k]
   if(pos.getZ(i)>.03&&abs(pos.getX(i))<xmax&&pos.getY(i)>ymin&&pos.getY(i)<ymax)indices.push(i,idx[k+1],idx[k+2])
 }
 geo.setIndex(indices)
 geo.boundingSphere=new T.Sphere(new T.Vector3(),10)
 return geo
}

// Горловина — единая овальная петля с округлым валиком и подворотом.
// В точках перехода к спинке сохраняются наклон и кривизна кромки.
function neckline(c,front,side,back){
 const centre=side+min(6,(front-side)*.07)
 return centre+(.5*(front+back)-centre)*c*c+.5*(front-back)*c
}
function torso(T,frontMap,backMap,quality,vanilla){
 return loft(T,bodyRows,quality?440:320,([w,front,side,back,depth,offset],angle)=>{
   const s=sin(angle),c=cos(angle),lateral=abs(s)
   const f=max(0,c),b=max(0,-c)
   const yoke=smooth(425,265,front)
   const contour=side+(front-side)*Math.pow(f,1.44)+(back-side)*Math.pow(b,1.74)
   const rolled=smooth(308,203,front)
   const curve=contour+(neckline(c,front,side,back)-contour)*rolled
   const seam=smooth(1020,1095,curve)
   const y=curve+seam*(1.9*sin(angle*5.0+.38)+1.4*cos(3*angle)-2*cos(6*angle))
   const fullness=1-.36*smooth(155,350,front)
   const x0=w*s+offset
   const x=x0+smooth(209,1024,y)*smooth(1140,1010,y)*(1.55*sin(angle*7+.003*y)+.9*cos(angle*15+.007*y))
   const plane=(c<0?-1:1)*Math.pow(abs(c),fullness)
   const z0=plane*depth-12*rolled*(1-c*c)
   const map=c>0?frontMap:backMap
   const uvx=x+627
   const high=c>0?map.ornament(uvx,y+(vanilla?11+18*smooth(94,147,abs(x))*smooth(290,870,y):0)):0
   const bend=smooth(175,245,y)*smooth(1150,1090,y)
   const drape=map.drape(uvx,y)*bend*(1-.82*smooth(1,11,high))
   const fold=smooth(240,320,y)*smooth(1160,1090,y)
   const underarm=bell(abs(x)-299,32)*bell(y-452,170)
   const shift=fold*(3.25*sin(8*angle+y*.004)+1.7*cos(13*angle-y*.008)+bell(y-1045,77)*4.3*sin(16*angle+y*.018))
   const fixed=c>0?smooth(104,56,abs(x))*smooth(500,634,y)*smooth(1040,984,y):0
   const z=z0+plane*((drape+shift)*(1-fixed)-9*underarm)
   const sideMix=yoke*smooth(.0,.6,abs(s))*smooth(.63,.05,abs(c))*smooth(188,241,w)
   const ao=1-.055*smooth(.86,1,lateral)*bell(y-534,231)-.024*underarm
   const turn=smooth(.82,1,lateral)*smooth(423,780,y)
   const inward=s*(15+6*smooth(1070,1120,y))*turn
   const hem=smooth(1096,1108,y)
   const rib=offset+w*(s*.49+Math.asin(s)*.27)
   const u=(x-inward)*(1-hem)+hem*rib
   return [x,y,z,c,sideMix,627-z,ao,high,u]
 })
}
function sleeve(T,side,view,frontMap,backMap,quality){
 return loft(T,armRows,quality?152:116,([left,h,li,right,ri,d,shift],angle)=>{
   const s=sin(angle),c=cos(angle),outer=s*side
   const a=side===1?right:left,i=side===1?ri:li
   const x0=side*(a+i)*.5+(a-i)*.5*s
   const y=h+(-c*6.8+outer*1.65+sin(3*angle)*.83)*smooth(1160,1207,h)+bell(h-1073,35)*c*(side===1?4:-3)
   const sideMix=smooth(.38,.93,outer)*(1-smooth(1081,1118,h))
   const z0=shift+d*c
   const profile=627-z0
   const blend=smooth(257,395,h)*smooth(1114,1074,h)
   const drape=(c>0?frontMap:backMap).drape(x0+627,y)
   const cloth=blend*(drape*(1-sideMix)+sideMix*view.drape(profile,y))
   const elbows=bell(h-828,146)
   const t=side===1?1.4:.23
   const pinch=blend*(1.7*sin(angle*3+t+y*.009)+elbows*4.8*cos((y+20*sin(angle+t))*.046+t))
   const seam=y-armhole(x0)
   const welt=(2.2*bell(seam,5.6)-.84*bell(seam-6,3.8))*smooth(298,333,abs(x0))
   const z=shift+(d+cloth*.8+pinch*.84+welt)*c
   const x=x0+s*((pinch*.44+cloth*.33)*(.88-.38*sideMix)+welt)
   const ao=1-.085*smooth(-.11,-.92,outer)*bell(h-551,241)
   const cuff=smooth(1070,1120,y)
   const armpit=smooth(209,369,h)*smooth(1095,868,h)*smooth(-.68,-1,outer)
   const u0=x0-s*(4+smooth(390,980,y)*6)*smooth(.51,.97,abs(s))+side*armpit*(a-i)*.04
   const u=u0*(1-cuff)+cuff*(side*(a+i)*.5+(a-i)*.5*(s*.5+Math.asin(s)*.26))
   return [x,y,z,c,sideMix,profile,ao,seam,u]
 })
}

// Платье с коротким втачным рукавом. Нижний край трикотажа переходит
// в присборенную оборку, для неё задан собственный набор сечений.
const dressRows=[
 [108,128,56,74,72],[108,118,48,64,74],[111,115,46,63,76],[115,116,47,64,79],
 [123,123,53,72,84],[139,139,60,91,92],[145,147,62,99,94],
 [148,151,64,103,94],[162,166,70,113,99],[196,189,81,143,112],
 [232,215,95,165,121],[244,243,107,186,124],[242,277,141,222,127],
 [222,318,252,297,129],[210,357,344,358,130],[218,408,397,407,134],
 [224,477,470,474,137],[232,544,540,545,142],[241,618,611,619,148],
 [248,682,676,683,153],[256,745,739,747,158],[264,809,805,811,164],
 [274,885,880,884,170],[282,956,952,956,176],[289,1020,1016,1020,181],
 [295,1081,1077,1081,185],[297,1117,1113,1117,186],
 [296,1121,1117,1121,185],[293,1122,1118,1122,182],[292,1104,1100,1104,181]
]
const shortRows=[
 [208,112,24,17,-.41],[207,132,48,43,-.5],[215,156,56,62,-.52],
 [223,187,68,72,-.54],[241,228,77,80,-.59],[266,278,82,85,-.62],
 [289,325,73,84,-.64],[294,338,72,84,-.67],[300,348,72,83,-.69],
 [303,356,71,82,-.71],[304,358,68,80,-.71],[303,356,66,78,-.71],
 [292,335,64,75,-.71],[284,315,63,74,-.71],[282,311,61,72,-.71],[276,305,1,1,-.71]
]
function fallFolds(a,h){
 const t=smooth(354,1110,h)
 return t*(6.1*sin(7*a+.004*h)+5.3*cos(4*a-1.6)+3.6*sin(12*a-.002*h)
    +2.6*cos(17*a+.005*h)+2.5*sin(9*a-.78))
}
function hemLine(a){
 return 1082-4*sin(a)**2+5.4*sin(3*a+.4)+4.8*cos(7*a-.21)+2.3*sin(13*a)
}
function frock(T,profile,high){
 return loft(T,dressRows,high?408:308,([w,front,side,back,depth],angle)=>{
   const s=sin(angle),c=cos(angle),l=abs(s)
   const top=smooth(247,153,front)
   const contour=side+((c>0?front:back)-side)*c*c
   const y0=contour+top*(neckline(c,front,side,back)-contour)
   const folds=fallFolds(angle,y0)
   const x=(w+folds*.55)*s
   const y=y0+smooth(709,1066,front)*(hemLine(angle)-1082+4*s*s)
   const rise=c>0?profile.ornament(x+627,y):0
   const z=(depth+folds)*Math.sign(c)*Math.pow(abs(c),.91+.09*top)-7*top*s*s
   const sl=smooth(400,485,y)*smooth(.76,.998,l)
   const u=x*(1-.02*smooth(.87,1,l))
   const o=1-.08*smooth(.74,.97,l)*bell(y-354,118)
   return [x,y,z,c,sl,627-z,o,rise,u]
 })
}
function cap(T,side,high){
 return loft(T,shortRows,high?144:96,([mid,h,width,d,tilt],a)=>{
   const s=sin(a),outer=side*s,c=cos(a)
   const x=side*mid+s*width
   const y=h+outer*width*tilt
   const z=c*d
   const inner=smooth(80,65,d)*smooth(265,274,mid)*smooth(67,61,width)
   const sl=smooth(.49,.98,outer)*(1-inner)
   const u=x-s*7*smooth(.68,.985,abs(s))
   return [x,y,z,c,sl,624-z,1-.08*smooth(-.2,-.85,outer)-.52*inner,357-h,u]
 })
}

// Круглые нити под верхним слоем пряжи. У каждой своё начало,
// длина, крутка и жёсткость. Тонкие незакреплённые концы выходят
// за общий контур, сохраняют толщину при взгляде строго сбоку.
function yarn(T,id,cream,high){
 const roxy=id===0,snow=id===3,luna=id===1||snow
 const positions=[],indices=[],attrs=[]
 const steps=high?74:55,cols=high?7:6
 const count=roxy?22:luna?12:13
 for(const side of [-1,1])for(let n=0;n<count;n++){
   const k=n/(count-1),seed=n*1.619+side*.8
   const start=roxy?298:luna?299:342
   const length=roxy?941-55*k:snow?766-19*k:luna?(side>0?788:757)-k*9:cream?989-23*k:1015-8*k
   const end=length+10*sin(seed*3.1)+12*cos(seed*2.7)
   const size=(n%4===0?2.04:3.64)*(luna?.65:.92)
   const phase=2*PI*k+seed
   const radius=roxy?117:luna?85:121
   const lane=roxy?128+127*k:snow?114+61*k:luna?98+56*k:129+98*k
   const base=positions.length/3
   for(let i=0;i<=steps;i++){
     const t=i/steps,h=start+(end-start)*t
     const roots=1-Math.pow(1-t,2.4)
     const a0=(radius+(k-.55)*(luna?39:56))
     const curve=roxy?51*bell(h-610,104)*(1-k):luna?7*bell(h-503,77):21*bell(h-629,144)*(1-k)
     let distance=a0+(lane-a0)*roots+3.1*sin(h*.015+seed)+curve
     if(roxy)distance-=28*max(0,k-.7)*smooth(490,855,h)*(side>0?1.4:.75)
     if(!luna&&!roxy)distance-=9*bell(h-410,55)
     if(luna)distance-=(5+13*k)*(1-smooth(418,601,h))
     const x=side*distance+3.4*sin(11*t+phase)+.9*sin(h*.052+phase)
     const depth=luna?126+.071*(h-264):155+.087*max(0,h-377)
     const width=luna?209+max(0,h-345)*.124:305+max(0,h-424)*.091
     const z0=depth*Math.pow(max(.08,1-(x/width)**2),luna?.41:.32)
     const anchor=luna?28*(1-smooth(326,428,h)):0
     const z=z0+(roxy?16:12)+3*sin(phase)+4*cos(h*.009+seed)+(n%5===1?8:0)-16*bell(h-604,51)*(1-k)-anchor
     for(let q=0;q<cols;q++){
       const a=q*TAU/cols
       const r=size*(1+.07*sin(2*a+.33*h+phase))*(1-.38*smooth(.963,1,t))
       positions.push((x+sin(a)*r)/100,(625-h)/100,(z+cos(a)*r)/100)
       attrs.push(sin(a),cos(a),seed,k,t,x)
       if(i){
         const u=base+(i-1)*cols+q,v=base+(i-1)*cols+(q+1)%cols
         indices.push(u,u+cols,v,u+cols,v+cols,v)
       }
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 const b=new T.InterleavedBuffer(new Float32Array(attrs),6)
 geo.setAttribute('cloth',new T.InterleavedBufferAttribute(b,4,0))
 geo.setAttribute('detail',new T.InterleavedBufferAttribute(b,2,4))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}

// Нижний слой юбки имеет замкнутое сечение и подгиб, видимый в профиль.
function petticoat(T,id,cream){
 const snow=id===3,luna=id===1||snow,roxy=id===0
 const top=roxy?558:snow?511:luna?453:cream?586:606
 const hem=roxy?666:snow?611:luna?592:cream?728:745
 const rings=[[.05,top,9],[.16,top+14,11],[.55,top+(hem-top)*.53,18],
 [.93,hem-10,23],[1,hem-4,24],[.98,hem-1,22],[.9,hem-4,18],[.77,hem-12,9],[.5,hem-16,3]]
 return loft(T,rings,160,([open,h,d],a)=>{
   const s=sin(a),c=cos(a)
   const width=snow?43+open*51:(luna?58:60)+open*(luna?43:roxy?75:70)
   const wave=(snow?3.4*sin(a*9)+1.2*cos(a*14):2.7*sin(a*22)+1.5*cos(31*a))*open
   const x=(width+wave)*s
   const y=h-open*s*s*(luna?23:roxy?37:30)+wave
   const base=luna?126+.078*(h-355):158+.085*(h-457)
   const z=base+(d+wave)*(snow?.63:luna?1.27:1.04)*c+2
   return [x,y,z,c,open,0,1,1,x*.94]
 })
}

// Сборка фатина вдоль одной тесьмы. По три полосы разной длины
// направлены вверх и вниз, перекрытия просвечивают между складками.
function netting(T,high){
 const positions=[],attrs=[],indices=[]
 const cols=high?740:500, rows=high?11:8
 for(let layer=0;layer<8;layer++){
   const base=positions.length/3
   const sign=layer%2===0?-1:1, course=layer>>1, seed=layer*2.39
   for(let j=0;j<=rows;j++)for(let q=0;q<cols;q++){
     const a=TAU*q/cols,t=j/rows
     const gust=sin(9*a+seed)+.67*cos(17*a-.25*seed)
     const phase=(79+course*8)*a+seed+1.23*sin(15*a+seed)+.85*cos(28*a-seed)+.81*sin(11*a+.6*seed+t*2.)
     const crease=phase+t*(1.9*sin(a*22+seed)+.58*gust)
     const fold=sin(crease)+.31*cos(crease*2+.31)+.39*sin(37*a+seed+t*3.)
     const phi=a+t*(.025*gust+.062*cos(13*a+seed)*t+.019*cos(crease))
     const length=(sign<0?76:97)-course*19+5*gust+5.6*cos(48*a+seed)+4.4*cos(25*a+seed)
     const edge=sin(58*a+seed)+.75*sin(121*a+seed*.8)
     let y=hemLine(phi)+sign*t*(length+(3.8+course*1.6)*edge)+t*(5.2+4*course)*fold
     const flare=10+course*15+4.4*gust
     let gather=4+flare*Math.pow(t,.63)+(.24+.76*t)*(10.6*fold+4.4*cos(33*a+seed))
     // Короткие петли поперёк линии сборки скрывают стежки. Кромки
     // развёрнуты в разные стороны, поэтому середина не делится надвое.
     if(layer===6){
       const bow=sin(PI*t),bias=sign*(19+8*gust)
       y=hemLine(phi)+bias+sign*(t-.5)*(66+12*edge)+13*fold+8*sin(a*22+seed)
       gather=7+bow*(38+6*gust)+11.6*fold+4*edge
     }else if(layer===7){
       const bow=sin(PI*t)
       y=hemLine(phi)+5+(t-.5)*(116+10*edge)+5.2*fold+5*gust
       gather=17+bow*(33+7*gust)+3.6*fold+2.6*edge
     }
     const baseFold=fallFolds(phi,1082)
     const x=(295+.55*baseFold+gather)*sin(phi)
     const z=(185+baseFold+gather)*cos(phi)
     // Непрерывная развёртка вдоль тесьмы, включая профиль и спинку.
     const along=2/PI*Math.asin(sin(2*a+.41*layer))
     const u=layer===7?273*2/PI*Math.asin(sin(2*a+.13))+4*gust:215*along+12*gust+5*fold
     const v=layer===7?1057+1.45*(y-hemLine(phi))+2*fold:layer===6?1061+sign*(t-.5)*166+7*gust:1061+sign*(t*80+4.5*fold)+4*gust
     positions.push(x/100,(625-y)/100,z/100)
     attrs.push(crease,layer,v,t,0,u)
     if(j){
       const i=base+(j-1)*cols+q,k=base+(j-1)*cols+(q+1)%cols
       if(sign>0)indices.push(i,i+cols,k,i+cols,k+cols,k)
       else indices.push(i,k,i+cols,i+cols,k,k+cols)
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 const b=new T.InterleavedBuffer(new Float32Array(attrs),6)
 geo.setAttribute('cloth',new T.InterleavedBufferAttribute(b,4,0))
 geo.setAttribute('detail',new T.InterleavedBufferAttribute(b,2,4))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}

// Инерция измеряется относительно плечевой линии. Ускорение вала действует
// на каждый подвес. Два звена передают движение от локтя к запястью
// и от закреплённой пряди к её концу. Интегрирование с шагом до 1/120 с.
function pendulums(T){
 const cloth=new T.Vector4(0,0,0,0),trim=new T.Vector4(0,0,0,0)
 const states=Array.from({length:8},()=>({x:0,v:0}))
 let lastYaw=null,speed=0
 function clear(yaw){
   for(const s of states)s.x=s.v=0
   cloth.set(0,0,0,0);trim.set(0,0,0,0)
   speed=0;lastYaw=yaw
 }
 function step(yaw,dt,reduced){
   if(lastYaw===null||reduced){clear(yaw);return false}
   const diff=Math.atan2(sin(yaw-lastYaw),cos(yaw-lastYaw))
   lastYaw=yaw
   const goal=min(8,max(-8,diff/dt))
   const count=Math.ceil(dt*120),h=dt/count
   function advance(i,w,damping,gain,parent,acc){
     const u=states[i]
     const force=w*w*(parent-u.x)-2*w*damping*u.v-gain*(acc+.72*w*speed)
     u.v+=force*h;u.x+=u.v*h
   }
   for(let j=0;j<count;j++){
     const a=(goal-speed)*(1-exp(-h*31))/h
     speed+=a*h
     advance(0,14.1,.69,.48,0,a)                    // плечо и локоть
     advance(1,9.3,.51,.58,states[0].x*.72,a)       // запястье
     advance(2,12.8,.66,.47,0,a)                    // основа
     advance(3,8.3,.55,.72,states[2].x*.36,a)       // подол с фатином
     advance(4,11.3,.54,.91,0,a)                    // середина пряди
     advance(5,7.8,.42,.75,states[4].x*.78,a)       // кончики
     advance(6,16.3,.5,.56,0,a)                     // юбка на аппликации
     advance(7,10.6,.47,.59,states[4].x*.47,a)      // вторичные пряди
   }
   const limit=(i,m)=>m*Math.tanh(states[i].x/m)
   cloth.set(limit(0,.15),limit(1,.234),limit(2,.092),limit(3,.31))
   trim.set(limit(4,.25),limit(5,.41),limit(6,.22),limit(7,.33))
   if(abs(speed)<.002&&states.every(q=>abs(q.v)<.005&&abs(q.x)<.0006)){
     clear(yaw);return false
   }
   return true
 }
 return {cloth,trim,step,clear}
}

// Сечения описывают покой. Поворот деформирует геометрию в пространстве
// вещи до применения матрицы камеры. Координаты вязки остаются на ткани.
const shared=`
 uniform vec4 swing,trim;
 uniform float part,design,cream,snow,darkDress;
 uniform sampler2D pieceMap;
 varying vec3 local,normalRest,cam,viewNormal;
 varying vec4 vCloth;
 varying float rise,stitch;
 float dollEnd(){return design<.5?930.:(design<1.5?785.:1024.-32.*cream);}
 float waistband(){return design<.5?536.:(design<1.5?448.+58.*snow:599.-18.*cream);}
 float dollHem(){return design<.5?676.:(design<1.5?605.+24.*snow:755.-17.*cream);}
 float strand(float x,float y){
   float t=smoothstep(344.,dollEnd()+52.,y);
   float tips=smoothstep(500.,dollEnd(),y);
   float phase=sin(.043*x-.006*y)+.46*sin(x*.085+.01*y);
   float secondary=mix(trim.y,trim.w,clamp(.24+.20*phase,0.,.66));
   float deflection=t*(mix(trim.x,secondary,tips)*(.95+.06*phase)+.055*trim.w);
   // Локти и кружево удерживают пряди до уровня подола куклы.
   if(design<.5)deflection*=.51+.61*smoothstep(555.,846.,y);
   return deflection;
 }
 // Под свободными прядями лежит чистый трикотаж. Переход захватывает
 // также исходную тень от пряжи, а новая тень следует за движением.
 float clearCloth(float x,float h){
   float ax=abs(x);
   if(snow>.5){
     float sides=smoothstep(119.,132.,ax)*smoothstep(336.,401.,h);
     float low=smoothstep(530.,550.,h)*(1.-smoothstep(789.,819.,h));
     return max(sides*(1.-smoothstep(781.,821.,h)),low*smoothstep(42.,54.,ax))*(1.-smoothstep(199.,218.,ax));
   }
   float lift=design<.5?675.:(design<1.5?dollHem():745.-16.*cream);
   float lengthY=dollEnd();
   float inside=design<.5?71.:(design<1.5?44.:65.);
   float outside=design<.5?291.:(design<1.5?200.:262.);
   float clean=smoothstep(inside-5.,inside+16.,ax)*(1.-smoothstep(outside,outside+31.,ax));
   clean*=smoothstep(lift-4.,lift+24.,h)*(1.-smoothstep(lengthY+24.,lengthY+66.,h));
   float width=design<.5?168.:(design<1.5?99.+14.*snow:152.);
   float top=smoothstep(361.,505.,h)*smoothstep(width-4.,width+16.,ax);
   top*=(1.-smoothstep(outside,outside+30.,ax))*(1.-smoothstep(lengthY+24.,lengthY+66.,h));
   return max(clean,top);
 }
 float yarnCut(vec4 mask,float y){
   // Контур прикреплён у висков. Дальше неподвижную пряжу
   // и её запечённую тень заменяет изнаночная карта трикотажа.
   if(design<.5)return max(mask.a,smoothstep(316.,389.,y)*smoothstep(.02,.4,mask.r));
   if(snow>.5)return smoothstep(.05,.46,mask.r)*smoothstep(331.,413.,y);
   return smoothstep(.47,.81,mask.r)*smoothstep(355.,465.,y);
 }
 float skirtFall(float y){
   return smoothstep(waistband(),dollHem(),y);
 }
`
const vertex=shared+`
  attribute vec4 cloth;
  attribute vec2 detail;
  #ifdef PARCEL
  uniform vec3 crease;
  // Сгиб по касательной к дуге. Длина внешней части ткани сохраняется.
  vec2 fold(vec2 p,float seam,float turnAngle,float radius){
    float d=p.x-seam;
    if(d<=0.||turnAngle<=0.)return p;
    float a=min(turnAngle,d/radius), trail=d-radius*a;
    float s=sin(a),c=cos(a);
    return vec2(seam+s*(radius+p.y)+trail*c,(radius+p.y)*c-radius-s*trail);
  }
  #endif
  vec2 turn(vec2 p,float a){
    float c=cos(a),s=sin(a);
    return vec2(p.x*c+p.y*s,p.y*c-p.x*s);
  }
  void main(){
    vec3 p=position*100.;
    float h=625.-p.y, x=p.x, ax=abs(p.x);
    float side=sign(p.x);
    bool dress=design>.5&&design<1.5;
    float t=smoothstep(210.,1220.,h);
    vCloth=cloth;
    rise=part==1.?0.:detail.x;
    stitch=part==1.?detail.x:0.;
    local=vec3(detail.y,h,p.z);
    normalRest=normal;
    viewNormal=normalMatrix*normal;
    float angle=swing.z*t*.5;
    if(part<.5||part>5.5){
      if(part<.5&&p.z>0. && ax<323. && h>183. && h<1064.){
        vec4 mask=texture2D(pieceMap,vec2(detail.y+627.,h)/1254.);
        float pull=max(yarnCut(mask,h),smoothstep(.46,.93,mask.g)*smoothstep(waistband()+22.,dollHem()-20.,h));
        if(design<.5){
          // Мелкие просветы в пряже определяют цвет, но не должны
          // вытягивать целые треугольники трикотажа к краю нити.
          float border=77.+16.*smoothstep(410.,469.,h)+66.*smoothstep(486.,614.,h);
          float body=smoothstep(border-21.,border+21.,ax);
          float under=smoothstep(553.,640.,h)*smoothstep(45.,82.,ax);
          pull=smoothstep(303.,396.,h)*max(body,under);
        }
        p.z+=rise*(1.-max(pull,clearCloth(detail.y,h)));
      }
      if(dress){
        float fall=smoothstep(386.,1150.,h);
        if(part>5.5)fall*=1.+.084*cloth.w*sin(2.+cloth.y*2.7);
        float frill=smoothstep(895.,1150.,h);
        float around=atan(p.x,p.z);
        angle+=swing.w*fall*fall*.8;
        float drag=fall*(.8*abs(swing.w)+.4*abs(swing.z));
        float flutter=frill*(sin(7.*around+.014*h)*swing.w+cos(13.*around)*swing.z);
        p.xz*=1.+.077*drag+.046*flutter;
        p.y+=frill*(20.*drag+25.*flutter)+fall*side*swing.w*11.;
        if(part>5.5)p.y+=cloth.w*(swing.w*12.+trim.w*7.)*sin(13.*around+cloth.y);
        p.z+=fall*(13.*swing.w*sin(5.*around)+flutter*25.);
      }
    }else if(part<1.5){
      float top=smoothstep(201.,814.,h);
      float forearm=smoothstep(572.,1190.,h);
      float wrist=smoothstep(1050.,1215.,h);
      float bend=top*swing.x*(1.-.7*forearm)+forearm*swing.y;
      if(dress){
         top=smoothstep(136.,371.,h);
         forearm=top;
         bend=top*(.43*swing.x+.095*swing.y);
      }
      angle=bend;
      float rebound=(swing.y-swing.x)*forearm;
      float openOut=abs(bend)*(.12+abs(bend)*1.54);
      p.x+=side*(openOut*ax+rebound*24.);
      p.y+=ax*bend*bend*.31+rebound*side*20.;
      p.z+=rebound*24.*cos(h*.016)*top;
      float squeeze=sin((h+side*22.)*.056)*smoothstep(495.,728.,h)*(1.-wrist);
      p.x+=side*squeeze*rebound*10.;
    }else if(part<2.5||part==4.){
      float hang=clamp((h-350.)/(dollEnd()-350.),0.,1.);
      float f=strand(x,h);
      if(part==4.)f+=hang*(trim.w-trim.y)*.17*sin(cloth.z);
      float loose=smoothstep(299.,429.,h);
      float comb=cos(x*.14-side*h*.02);
      float forward=4.+loose*(9.+3.9*comb+3.1*sin(x*.071+side*h*.006));
      float relief=mix(rise,max(rise,forward),loose);
      if(design<.5)relief=mix(relief,19.+4.8*comb+4.*sin(x*.095+side*h*.011),loose);
      float dx=f*(dress?120.:169.);
      if(design<.5&&part==4.)dx+=hang*trim.w*13.*cos(cloth.z);
      float lift=abs(f)*(design<.5?45.+11.*comb:64.+18.*comb);
      // Свободные концы описывают дугу, оставаясь снаружи трикотажа.
      p.z+=(part==4.?0.:relief+2.6)+lift+max(0.,-side*dx)*.49;
      p.x+=dx;
      p.y+=.49*dx*dx/max(215.,h-322.)+2.7*f*comb;
      p.z+=hang*(trim.w-trim.y)*17.;
    }else{
      float fall=skirtFall(h);
      float w=trim.z;
      float ripple=sin(.104*x+.009*h);
      float flare=fall*(dress?32.-5.*snow:design<.5?22.:26.);
      float relief=13.+flare+fall*(4.4*ripple+2.1*cos(x*.17));
      p.z+=(part==5.?0.:max(relief,rise)+2.)+fall*(abs(w)*39.+w*side*26.);
      p.x+=fall*w*(dress?73.:92.);
      p.y+=fall*(w*x*.28+abs(w)*(15.+5.*ripple));
    }
    p.xz=turn(p.xz,angle);
    #ifdef PARCEL
      float sideAngle=side<0.?crease.x:crease.y;
      p.z*=mix(.48,.103,smoothstep(0.,1.7,crease.x));
      p.z+=rise*.24;
      vec2 tuck=fold(vec2(abs(p.x),p.z),dress?272.:289.,sideAngle,34.);
      p.x=tuck.x*sign(p.x);
      p.z=tuck.y;
      float hem=dress?205.:217.;
      vec2 roll=fold(vec2(-p.y,p.z*.36),hem,crease.z,41.);
      p.y=-roll.x;
      p.z=roll.y+.64*p.z;
      p.z+=2.6*sin(p.x*.053)*smoothstep(222.,319.,abs(p.x))*crease.y;
    #endif
    vec4 view=modelViewMatrix*vec4(p*.01,1.);
    cam=view.xyz;
    gl_Position=projectionMatrix*view;
  }
`
const fragment=shared+`
 uniform sampler2D faceMap,backMap,sleeveMap;
 #ifdef PARCEL
 uniform vec2 shade;
 float exposure(){
   // Мягкая тень от стенок и приближающейся крышки.
   float rim=smoothstep(173.,309.,abs(local.x))+.67*smoothstep(693.,888.,local.y);
   float lid=1.-smoothstep(-295.,1560.,local.y+shade.y*1610.);
   return 1.-shade.x*(.023+.088*rim+.54*lid);
 }
 #else
 float exposure(){return 1.;}
 #endif
 float fiber(vec2 uv){
   vec3 p=fract(vec3(floor(uv).xyx)*vec3(.1031,.103,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z)-.5;
 }
 // Отделяем окраску хлопка от студийного света в трёх проекциях.
 // В светлых тонах сохраняем фактуру, рассеянный свет следует за формой.
 vec3 neutralWeave(vec3 src){
   // Сохраняем рисунок складок спинки и рукавов в обеих расцветках.
   float value=dot(src,vec3(.39,.46,.15));
   float density=clamp(.104+.34*(value-.585),.025,.205);
   return mix(src,vec3(.99,.97,1.04)*density,darkDress);
 }
 vec3 jersey(vec3 src,vec3 n,vec2 grain,float inner){
   float tone=dot(src-vec3(.958,.294,.582),vec3(.48,.46,.21));
   float shade=clamp(min(0.,tone)*.74+min(.055,max(tone,0.))*.45,-.27,.032);
   vec3 dye=vec3(.959,.333,.612)+shade*vec3(.87,.86,.92);
   float key=dot(n,normalize(vec3(-.47,.56,.81)));
   float bounce=dot(n,normalize(vec3(.86,.13,.43)));
   float light=.89+.112*key+.049*bounce+.019*max(n.y,0.);
   float nap=fiber(grain*.79)*.026+fiber(grain*vec2(.56,1.31))*.014;
   if(darkDress>.5){
     float charcoal=clamp(.027+.74*dot(src,vec3(.3,.54,.16)),.041,.22);
     float fill=.82+.29*key+.11*bounce+.065*abs(n.y);
     return vec3(.99,.965,1.035)*charcoal*(fill-.12*inner)+nap*.49;
   }
   return dye*(light-.08*inner)+nap;
 }
 void main(){
   float y=local.y, x=local.x, ax=abs(x);
   bool dress=design>.5&&design<1.5;
   bool sleeve=part>.5&&part<1.5;
   vec3 n=normalize(cross(dFdx(cam),dFdy(cam)));
   vec3 key=normalize(vec3(-.57,.82,.87));
   if(part==6.){
     // Каждая полоса получает участок настоящего фатина в масштабе
     // волокон. На пересечениях просвечивает цвет соседнего слоя.
     float t=vCloth.w;
     vec3 textile=texture2D(faceMap,vec2(x+627.,vCloth.z)/1254.).rgb;
     float threads=fiber(vec2(x,local.y)*1.4);
     float pleat=dot(n,key);
     float rim=smoothstep(.83,1.,t);
     float middle=step(5.5,vCloth.y);
     float transmission=.833+.113*max(0.,pleat)+.065*abs(pleat)+.07*t+.05*cos(vCloth.x);
     float openness=.33+.15*(1.-abs(n.z))+.27*(1.-t)+.08*sin(vCloth.x);
     float tone=sin(vCloth.x*.141+vCloth.y*3.4)+.47*sin(vCloth.x*.074+vCloth.y);
     vec3 tint=mix(vec3(.889,.857,1.),vec3(1.,.916,.857),smoothstep(-.8,1.,tone));
     if(darkDress>.5){
       tint=vec3(.146,.142,.159)*(.98+.14*tone+.21*pleat);
       textile=clamp(textile,vec3(.024),vec3(.285));
       transmission+=.09*abs(pleat);
     }
     vec3 gauze=mix(textile,tint,.36+.23*smoothstep(.15,.83,abs(tone)));
     gauze=mix(gauze,textile,.43*middle);
     float alpha=clamp(openness+.18*threads-.11*rim+.21*middle,.09,.81);
     if(vCloth.y>6.5){
       gauze=mix(textile,tint,.2);
       transmission=mix(transmission,.995,.54);
       alpha=.72*smoothstep(0.,.27,t)*(1.-smoothstep(.72,1.,t));
     }
     gl_FragColor=vec4((gauze*transmission+.036*threads)*exposure(),alpha);
     return;
   }
   float turn=vCloth.x;
   float fb=smoothstep(-.18,.18,turn);
   float cuff=smoothstep(1087.,1123.,y);
   float collar=(1.-smoothstep(122.,204.,y))*(1.-smoothstep(148.,230.,ax));
   float shoulder=(1.-smoothstep(205.,298.,y))*smoothstep(175.,245.,ax);
   float sl=mix(vCloth.y,1.-smoothstep(19.,111.,abs(local.z)),shoulder);
   float vy=y;
   if(!dress){
     // Разворачиваем резинку вокруг манжеты до самого подворота. Тёмное
     // отверстие на плоском снимке не проецируется на обратную сторону.
     vy=mix(y,1106.+(y-1106.)*(sleeve?.76:.85),cuff);
     if(sleeve)sl*=1.-cuff;
   }else{
     sl=vCloth.y;
     shoulder=0.;
     if(y>803.)vy=803.+(y-803.)*.312;
   }
   vec2 xy=vec2(627.+x,vy);
   if(!dress)xy.x-=sign(x)*shoulder*smoothstep(222.,304.,ax)*17.;
   vec2 uv=xy/1254.;
   float profile=mix(vCloth.z,627.-local.z,shoulder);
   vec3 front=texture2D(faceMap,uv).rgb;
   vec3 back=texture2D(backMap,uv).rgb;
   vec2 sleeveUV=vec2(profile,vy);
   if(dress&&sleeve)sleeveUV=vec2(627.-local.z*.82,280.-.55*stitch);
   vec3 arm=texture2D(sleeveMap,sleeveUV/1254.).rgb;
   if(darkDress>.5){arm=neutralWeave(arm);back=neutralWeave(back);}
   vec3 fabric=mix(mix(back,front,fb),arm,sl);
   float coverage=1.;
   vec4 layer=texture2D(pieceMap,uv);
   vec3 ref=normalize(normalRest);
   float response=dot(n-vec3(ref.xy,abs(ref.z)),key);
   float soft=(.072+.035*smoothstep(3.,28.,rise))*response;
   float f=(1.+soft*(1.-shoulder*.86))*mix(vCloth.w,1.,shoulder);
   float edge=1.-clamp(n.z,0.,1.);
   f*=1.-.038*edge*edge;
   if(part==4.){
     float twine=dot(vCloth.xy,vec2(cos(y*.32+vCloth.z),sin(y*.32+vCloth.z)));
     float yarn=.78+.22*max(0.,dot(n,key))+.109*twine*twine;
     vec3 blue=vec3(.033,.172,.434)*(.98+.23*sin(vCloth.z*1.72));
     vec3 vanilla=vec3(1.,.844,.621)+vec3(.014,.064,.11)*sin(vCloth.z);
     vec3 moon=mix(vec3(.93,.26,.56),vec3(.97,.71,.88),.51+.48*sin(vCloth.z));
     if(snow>.5)moon=vec3(.976,.953,.944)*(.975+.025*sin(vCloth.z));
     vec3 wool=design<.5?blue:(design<1.5?moon:vanilla);
     gl_FragColor=vec4(clamp((wool*yarn+vec3(.011*twine))*exposure(),0.,1.),1.);
     return;
   }
   if(part==5.){
     fabric=front;
     if(snow>.5)fabric=texture2D(faceMap,vec2(618.+.73*x,555.+.43*(y-555.))/1254.).rgb;
     f=.84+.12*max(0.,dot(n,key))-.16*edge;
   }else if(part>1.5){
     float alpha=part<2.5?layer.r:layer.g;
     if(alpha<.13)discard;
     coverage=smoothstep(.13,.82,alpha);
     fabric=front;
     if(snow>.5&&part==2.)fabric=mix(front,vec3(1.,.967,.957)*max(.69,front.r),.63*(1.-coverage));
     if(snow>.5&&part==3.){
       vec3 fold=texture2D(faceMap,vec2(618.+.78*x,560.+.60*(y-560.))/1254.).rgb;
       fabric=mix(fold,front,smoothstep(.15,.43,front.g)*smoothstep(-.15,.016,front.b-front.r));
     }
     if(design<.5&&part==2.){
       // Убираем примесь цвета свитшота в полупрозрачных краях нитей.
       float b=clamp(front.b,.095,.93);
       fabric=vec3(min(front.r,.17*b+.014),min(front.g,.42*b+.015),b);
     }
     if(!gl_FrontFacing)f*=.79;
   }else{
     if(!sleeve && turn>0. && ax<326. && y>265. && y<1110.){
       float hidden=yarnCut(layer,y);
       float remove=max(hidden,smoothstep(.47,.85,layer.g)*smoothstep(waistband()+18.,dollHem()-13.,y));
       if(snow>.5){
         float clearSkirt=smoothstep(505.,537.,y)*(1.-smoothstep(631.,640.,y));
         remove=max(remove,clearSkirt*(1.-smoothstep(66.,108.,ax)));
       }
       float dx=strand(x,y)*(dress?120.:169.);
       vec2 offset=vec2(dx+7.,10.-dx*dx*.00087)/1254.;
       float hanging=texture2D(pieceMap,uv-offset,2.1).b;
       vec2 skirt=vec2(trim.z*88.*skirtFall(y)+4.,10.)/1254.;
       float lace=design<.5?texture2D(pieceMap,uv-skirt,2.7).g:texture2D(pieceMap,uv-skirt).a;
       float continuity=1.-smoothstep(22.,59.,abs(y-dollHem()));
       vec3 under=back;
       if(continuity>0.&&ax<(dress?44.:67.)){
         float from=dollHem()+(design<.5?17.:(design<1.5?19.:9.));
         float w=dress?43.:66.;
         under=mix(under,texture2D(faceMap,vec2(uv.x,from/1254.)).rgb,continuity*(1.-smoothstep(w-8.,w,ax)));
       }
       remove=max(remove,clearCloth(x,y))*smoothstep(.03,.41,turn);
       fabric=mix(fabric,under,remove);
       float shadow=(hanging*(.147+.078*remove)+lace*.15);
       if(design<.5){
         float attached=1.-texture2D(pieceMap,uv-vec2(.002,.006),2.7).a;
         shadow*=1.-.49*smoothstep(8.,56.,abs(dx));
         shadow*=1.-smoothstep(286.,324.,ax);
         shadow+=.10*attached*hidden*(1.-smoothstep(590.,683.,y));
         f*=1.-shadow*smoothstep(.04,.33,turn);
       }else f*=1.-shadow*(1.-smoothstep(7.,23.,rise)*.55);
     }
     if(dress){
       vec3 face=normalize(viewNormal)*(gl_FrontFacing?1.:-1.);
       vec3 softNormal=normalize(face*.64+n*.36);
       float shadow=smoothstep(987.,1077.,y);
       if(sleeve){
         fabric=jersey(arm,softNormal,vec2(x+.35*local.z,y),.0);
         float d=stitch;
         float thread=.5+.5*cos(104.*atan(local.z,abs(local.x)-299.));
         float lines=exp(-pow(abs(d-20.)*.61,2.))+exp(-pow(abs(d-26.)*.63,2.));
         f*=1.-lines*(.051+.048*thread)-.067*exp(-abs(d)*.16);
         f*=1.-.145*smoothstep(.28,.85,1.-vCloth.w);
       }else{
         float frame=smoothstep(215.-52.*snow,233.-56.*snow,y)*(1.-smoothstep(788.,819.,y))*(1.-smoothstep(174.,203.,ax));
         float accent=max(smoothstep(.34,.49,fabric.g),1.-smoothstep(.27,.54,fabric.r-fabric.g));
         if(darkDress>.5)accent=smoothstep(.16,.33,max(fabric.r,max(fabric.g,fabric.b)));
         float badge=frame*max(accent,smoothstep(4.,12.,rise))*smoothstep(.2,.52,turn);
         vec3 cotton=jersey(fabric,softNormal,vec2(x+.4*local.z,y),shadow);
         float neck=(1.-smoothstep(148.,185.,y))*(1.-smoothstep(124.,159.,ax));
         fabric=mix(cotton,fabric,max(badge,.58*neck));
         float net=smoothstep(1041.,1111.,y);
         fabric=mix(fabric,mix(vec3(.99,.702,.794),vec3(.071,.067,.08),darkDress),net);
         f*=1.-.045*shadow;
       }
     }else{
       float seam=smoothstep(1198.,1217.,y);
       f*=1.-(sleeve?.085:.077)*seam;
       if(sleeve){
         // Кант и ряд коротких стежков заданы в координатах оката.
         float d=stitch;
         float aa=max(1.,fwidth(d));
         float thread=.5+.5*cos(132.*atan(local.z,abs(local.x)-338.));
         float welt=exp(-pow(abs(d+2.)/4.7,2.));
         float finish=smoothstep(299.,330.,ax);
         float seam=.048*welt-.116*exp(-pow(abs(d-5.)/3.2,2.));
         seam-=(.02+.061*thread)*exp(-pow(abs(d+9.)/max(1.45,aa),2.));
         f+=seam*finish;
         fabric+=.019*finish*welt*(1.-smoothstep(.08,.27,fabric.r));
         float rib=abs(turn);
         f*=1.-.12*smoothstep(1206.,1215.,y+6.8*turn);
         f+=.03*exp(-pow(abs(y+6.8*turn-1201.)*.21,2.));
         f*=1.-.044*cuff*(1.-rib);
       }else{
         float contact=(1.-smoothstep(.0,.45,abs(turn)))*smoothstep(335.,475.,y)*(1.-smoothstep(806.,1120.,y));
         f*=1.-.097*contact*(1.-abs(swing.y)*2.1);
       }
     }
     if(!gl_FrontFacing){
       if(!sleeve&&y<276.){
         // Лента проходит по дуге внутри ворота. Центральная бирка
         // лежит на подкладке, не дублируется у боковых швов.
         float u=atan(x,-local.z)*(dress?99.:103.);
         float xx=abs(u);
         float ix=xx<47.?xx:53.+9.*sin((xx-47.)/9.-.73);
         float iy=min(y+(dress?14.:21.)*smoothstep(42.,157.,xx),(dress?96.:130.)-7.*smoothstep(52.,124.,xx));
         fabric=texture2D(faceMap,vec2(627.+sign(x)*ix,iy)/1254.).rgb;
         float inside=dress?smoothstep(85.,102.,y):smoothstep(127.,138.,y);
         vec3 facing=neutralWeave(texture2D(backMap,vec2(627.+x,404.+y)/1254.).rgb);
         fabric=mix(fabric,facing*.87,inside);
         f=.956-.11*smoothstep(51.,173.,ax)-.1*smoothstep(109.,184.,y);
       }else f=sleeve?.42:.69;
     }
   }
   vec3 color=fabric*f+(dress?vec3(0.):vec3(.008,.006,.008)*edge*edge);
   gl_FragColor=vec4(clamp(color*exposure(),0.,1.),coverage);
 }
`

// Одна выкройка и карты ткани для вращения и складывания в коробку.
function makeForm(renderer,high,parcel=false){
 const T=window.THREE
 const group=new T.Group()
 const aniso=min(4,renderer.capabilities.getMaxAnisotropy())
 const physics=pendulums(T)
 const common={
   snow:{value:0},darkDress:{value:0},
   faceMap:{value:null},backMap:{value:null},sleeveMap:{value:null},pieceMap:{value:null},
   design:{value:0},cream:{value:0},swing:{value:physics.cloth},trim:{value:physics.trim},crease:{value:new T.Vector3()},shade:{value:new T.Vector2()}
 }
 const materials=[0,1,2,3,4,5,6].map(part=>new T.ShaderMaterial({
   vertexShader:vertex,fragmentShader:fragment,
   defines:parcel?{PARCEL:1}:{},
   uniforms:{...common,part:{value:part}},side:part===4?T.FrontSide:T.DoubleSide,
   transparent:part===6||part===2||part===3,depthWrite:part!==6,forceSinglePass:part!==6
 }))
 const decoded=new Map(),textures=new Map(),maps=new Map()
 function open(key){
   if(!decoded.has(key)){
     const image=new Image()
     image.src=window.EDN_KNIT?.[key]||media(key)
     decoded.set(key,image.decode().then(()=>image))
   }
   return decoded.get(key)
 }
 function relief(key,design=0){
   if(!maps.has(key))maps.set(key,open(key).then(img=>field(img,design)))
   return maps.get(key)
 }
 function texture(key,cream,luna){
   if(!textures.has(key))textures.set(key,open(key).then(img=>clothTexture(T,img,aniso,cream,luna,key.startsWith('arm-'))))
   return textures.get(key)
 }
 let version=0,displayed=-1
 async function dress(index){
   const token=++version
   if(index===displayed){
     if(!parcel)stage.removeAttribute('aria-busy')
     return
   }
   const {asset,tone,id,dress:luna}=looks[index]
   const light=tone==='vanilla',cream=light&&id===2,snow=id===3
   const fabric=luna?'luna':tone
   const patternKey=id===0?'item-0':asset
   if(!parcel)stage.setAttribute('aria-busy','true')
   const [face,back,arm,main,rear,sleeves,pattern]=await Promise.all([
      texture(asset,light,luna),texture('knit-'+fabric,light,luna),texture('arm-'+fabric,light,luna),
      snow?relief('item-3',4):luna?relief('item-1',3):id===0?relief('item-0',1):relief('item-2-berry',2),
      luna?null:relief('knit-pink'),luna?null:relief('arm-pink'),open(patternKey)
   ])
   if(token!==version)return
   const mask=pieces(T,pattern,id,cream)
   const prev=looks[displayed]
   const same=prev&&prev.id===id&&(id===0||prev.tone!=='vanilla'&&!cream)
   if(!same){
     const body=luna?frock(T,main,high):torso(T,main,rear,high,cream)
     const objects=[new T.Mesh(body,materials[0])]
     for(const side of [-1,1]){
       const geo=luna?cap(T,side,high):sleeve(T,side,sleeves,main,rear,high)
       objects.push(new T.Mesh(geo,materials[1]))
     }
     for(const part of [2,3]) objects.push(new T.Mesh(overlay(T,body,part,id),materials[part]))
     objects.push(new T.Mesh(yarn(T,id,cream,high),materials[4]))
     objects.push(new T.Mesh(petticoat(T,id,cream),materials[5]))
     if(luna)objects.push(new T.Mesh(netting(T,high),materials[6]))
     for(const mesh of group.children)mesh.geometry.dispose()
     group.clear()
     group.add(...objects)
     if(parcel)for(const mesh of group.children)mesh.frustumCulled=false
   }
   common.pieceMap.value?.dispose()
   common.pieceMap.value=mask
   common.faceMap.value=face
   common.backMap.value=back
   common.sleeveMap.value=arm
   common.design.value=luna?1:id
   common.snow.value=Number(snow)
   common.darkDress.value=Number(tone==='luna-black')
   common.cream.value=Number(cream)
   displayed=index
   decoded.clear()
   if(!parcel){
     stage.dataset.look=index
     stage.removeAttribute('aria-busy')
   }
   if(parcel){
     // В упаковщике держим только загруженный комплект, даже при смене цвета.
     for(const [key,promise] of textures)if(![asset,'knit-'+fabric,'arm-'+fabric].includes(key)){
       promise.then(tex=>tex.dispose())
       textures.delete(key)
     }
   }
 }
 function dispose(){
   ++version
   for(const mesh of group.children)mesh.geometry.dispose()
   for(const m of materials)m.dispose()
   common.pieceMap.value?.dispose()
   for(const tex of textures.values())tex.then(t=>t.dispose()).catch(()=>{})
   textures.clear();decoded.clear();maps.clear()
 }
 return {group,physics,dress,dispose,crease:common.crease.value,shade:common.shade.value,get displayed(){return displayed}}
}
Object.assign(window.EDNStudio,{makeForm,sources})

async function makeShirt(canvas,context){
 const T=window.THREE
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,7,-7,.1,80)
 camera.position.set(0,0,22)
 camera.lookAt(0,0,0)
 const form=makeForm(renderer,innerWidth>700),{group,physics,dress}=form
 scene.add(group)
 do{await dress(targetColor)}while(form.displayed!==targetColor)

 let zoom=1,targetZoom=1,yaw=0,pitch=0,omega=0,tilt=0,aim=null
 let dragging=false,point,frame=0,last=0,phase=0,appeared=false,auto=true
 function resize(){
   const w=stage.clientWidth,h=stage.clientHeight
   if(!w||!h)return
   const resolution=min(2.35,max(1.55,devicePixelRatio),1740/max(w,h))
   renderer.setPixelRatio(resolution)
   renderer.setSize(w,h,false)
   const range=6.87
   camera.top=range*max(1,h/w);camera.bottom=-camera.top
   camera.right=range*max(1,w/h);camera.left=-camera.right
   camera.updateProjectionMatrix()
   start()
 }
 function paint(time){
   frame=0
   if((appeared&&(!visible||scrolling()))||document.hidden||get('#panel').open)return
   const dt=min(.055,max(.003,(time-last)/1000))
   if(appeared&&dt<1/69&&!dragging&&!prefers.matches){start();return}
   last=time
   const f=prefers.matches?1:1-exp(-dt*8.6)
   if(!dragging&&aim!==null){
     yaw+=(aim-yaw)*f
     if(abs(aim-yaw)<.002){yaw=aim;aim=null}
   }else if(!dragging){
     yaw+=omega*dt
     omega*=exp(-dt*5.45)
   }
   if(!prefers.matches){phase+=dt}
   else phase=0
   const float=auto&&!prefers.matches
   const oscillate=float?.115*sin(phase*.56-.65):0
   if(!dragging)pitch+=(-pitch)*f
   tilt+=(oscillate-tilt)*f
   group.rotation.set(pitch+(float?.013*cos(phase*.72):0),yaw+tilt,float?.007*sin(phase*.72):0,'YXZ')
   group.position.y=.065+(float?.055*sin(phase*1.3):0)
   zoom+=(targetZoom-zoom)*f
   camera.zoom=zoom;camera.updateProjectionMatrix()
   
   const width=.47+.53*abs(cos(yaw+tilt))
   updateShadow(width)
   const moving=physics.step(yaw+tilt,dt,prefers.matches)
   renderer.render(scene,camera)
   if(!appeared){
     appeared=true
     stage.classList.add('ready')
     if(!prefers.matches)canvas.animate([{opacity:.1},{opacity:1}],{duration:480})
   }
   const need=moving||dragging||aim!==null||abs(omega)>.003||abs(targetZoom-zoom)>.002||abs(tilt-oscillate)>.001||abs(pitch)>.002
   if(visible&&(float||need))start()
 }
 function start(){if(!frame)frame=requestAnimationFrame(paint)}
 function manual(){auto=false;yaw+=tilt;tilt=0;omega=0;aim=null;start()}
 function turn(dir){
   const from=aim??yaw
   manual();aim=from+PI*.25*dir
 }
 function zoomIn(){
   targetZoom=targetZoom===1?1.56:1
   const pressed=targetZoom>1
   stage.classList.toggle('zoom',pressed)
   const b=get('#enlarge')
   b.setAttribute('aria-pressed',String(pressed))
   b.setAttribute('aria-label',pressed?'Отдалить модель':'Приблизить модель')
   b.querySelector('use').setAttribute('href',pressed?'#i-minus':'#i-zoom')
   start()
 }
 stage.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return
   point={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId}
   dragging=e.pointerType==='mouse'
   if(dragging)manual()
   stage.setPointerCapture(e.pointerId)
 })
 stage.addEventListener('pointermove',e=>{
   if(point?.id!==e.pointerId||!e.isPrimary)return
   const dx=e.clientX-point.x,dy=e.clientY-point.y
   if(!dragging){
     if(abs(dx)<6||abs(dx)<abs(dy)*1.12)return
     manual()
     dragging=true
   }
   const da=dx*TAU/(stage.clientWidth*1.25)
   const dt=max(10,e.timeStamp-point.t)
   yaw+=da;pitch=min(.26,max(-.26,pitch+dy*.006))
   omega=prefers.matches?0:min(4,max(-4,da*1e3/dt))
   point={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId}
   start()
 })
 function end(e){
   if(point?.id!==e.pointerId)return
   const elapsed=e.timeStamp-point.t
   point=null
   if(!dragging)return
   dragging=false
   if(elapsed>80||e.type==='pointercancel')omega=0
   start()
 }
 ;['pointerup','pointercancel','lostpointercapture'].forEach(ev=>stage.addEventListener(ev,end))
 stage.addEventListener('keydown',e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}
   if(e.key==='Home'){e.preventDefault();manual();yaw%=TAU;aim=TAU*Math.round(yaw/TAU)}
   if(e.key==='Enter'||e.key===' '){e.preventDefault();zoomIn()}
 })
 get('#enlarge').addEventListener('click',zoomIn)
 document.querySelectorAll('[data-turn]').forEach(b=>b.addEventListener('click',()=>turn(+b.dataset.turn)))
 prefers.addEventListener('change',start)
 new MutationObserver(start).observe(get('#panel'),{attributes:true,attributeFilter:['open']})
 const ro=new ResizeObserver(resize);ro.observe(stage)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stage.classList.remove('ready')})
 canvas.addEventListener('webglcontextrestored',()=>{appeared=false;resize()})
 stage.appendChild(canvas)
 resize()
 return {start,color(){
   if(cos(yaw)<.35){manual();aim=TAU*Math.round(yaw/TAU)}
   dress(targetColor).then(()=>{
     if(!prefers.matches)canvas.animate([{opacity:.74,scale:'.987'},{opacity:1,scale:'1'}],{duration:380,easing:'ease-out'})
     start()
   })
 }}
}
})()
