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
get('#palette').innerHTML=looks.map(({asset,color,kind,name},i)=>`
  <button class="sample" data-color="${i}" aria-pressed="${i===0}" aria-label="${kind} «${name}», ${color.toLowerCase()}">
    <img alt="" src="${media(asset)}" loading="lazy" draggable="false">
  </button>`).join('')
const buttons=Array.from(document.querySelectorAll('[data-color]'))
const {PI,sin,cos,min,max,abs,exp}=Math
const TAU=2*PI
const saturate=x=>min(1,max(0,x))
const hermite=x=>x*x*(3-2*x)
const smooth=(a,b,x)=>hermite(saturate((x-a)/(b-a)))
const bell=(x,w)=>exp(-x*x/(w*w))
let targetColor=0,controller=null,visible=false,started=false
let projectedWidth=''
function updateShadow(width){
  const value=width.toFixed(2)
  if(value===projectedWidth)return
  projectedWidth=value
  stage.style.setProperty('--extent',value)
}
function choose(index){
  if(index===targetColor&&controller)return
  const p=looks[index]
  targetColor=index
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
  studio.dataset.tone=p.tone
  studio.dataset.design=p.id
  studio.style.setProperty('--swatch',p.hex)
  get('#studio-name').textContent=p.name
  get('#studio-kind').textContent=p.kind
  get('#studio-note').textContent=p.id===1?'Звёзды в косах, маленький единорог и облако розового фатина по подолу.':p.id===0?'Синие косы из пряжи, красные очки и пушистое сердце. На юбке — кружево.':'Длинные светлые косы, узорный кокошник и алые сапожки. На юбке — двойная оборка.'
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
buttons.forEach((b,i)=>b.addEventListener('click',()=>choose(i)))
choose(0)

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
async function init(){
 if(!window.THREE)return fallback()
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
 if(!context)return fallback()
 if(!window.EDN_MEDIA&&!window.EDN_KNIT&&location.protocol==='file:')await new Promise((ok,fail)=>{
   const tex=document.createElement('script')
   tex.src='assets/knit.js'
   tex.onload=ok;tex.onerror=fail
   document.head.appendChild(tex)
 })
 controller=await makeShirt(canvas,context)
 controller.start()
}
new IntersectionObserver(([e])=>{
 if(e.isIntersecting&&!started){
   started=true
   init().catch(err=>{console.warn('Примерочная:',err);fallback()})
 }
},{rootMargin:'700px 0px'}).observe(studio)
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 if(visible)controller?.start()
}).observe(studio)
document.addEventListener('visibilitychange',()=>controller?.start())

// Изображения в системе координат выкройки. Поле по краю защищает
// контур при уменьшении текстур и при переходе между проекциями.
const N=1254,half=N/2
function clothTexture(T,image,aniso,ug,luna){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 canvas.width=canvas.height=N
 ctx.drawImage(image,0,0,N,N)
 const rgba=ctx.getImageData(0,0,N,N).data
 const data=new Uint32Array(rgba.buffer),v=new Uint16Array(data.length)
 const limit=ug?238:180
 for(let y=0;y<N;y++){
   for(let x=0,i=y*N;x<N;x++,i++){
     if(y>205&&y<1062&&x>291&&x<946 || y>77&&y<140&&x>582&&x<671)continue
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
 const tex=new T.DataTexture(new Uint8Array(rgba.buffer),N,N)
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.anisotropy=aniso
 tex.needsUpdate=true
 return tex
}

// Привязка рельефа к деталям вязки. Обе расцветки каждого фасона используют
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
   if(!design||y<202||y>1050||x>311)continue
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
// контуры пряжи и юбки, B и A — мягкий отпечаток для контактной тени.
function pieces(T,img,id,cream){
 const size=N, n=size*size, paper=document.createElement('canvas')
 paper.width=paper.height=size
 const ctx=paper.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0,size,size)
 const raw=ctx.getImageData(0,0,size,size).data
 const pixels=new Uint8Array(4*n),work=new Uint8Array(2*n)
 const roxy=id===0,luna=id===1
 const hem=roxy?678:luna?608:cream?739:755
 for(let y=286;y<1056;y++)for(let col=304;col<941;col++){
   const j=4*(y*size+col)
   const r=raw[j],g=raw[j+1],b=raw[j+2]
   const x=col-(roxy?623:luna?620:627),a=abs(x)
   let hair=0,skirt=0
   if(roxy){
     // Синяя пряжа. Не захватываем ни глаза, ни сапожки.
     if(a>62 && y<976)hair=smooth(-10,6,b-r)*smooth(-6,3,b-g)*smooth(0,8,b)*smooth(60,86,a)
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
     const inner=side>0?67+35*spread-21*smooth(643,800,y):70+12*spread
     const outer=side>0?107+49*spread+41*smooth(572,801,y):104+59*spread+25*smooth(571,761,y)
     const thread=max(smooth(-15,8,b-r),smooth(101,153,g))
     hair=smooth(302,370,y)*smooth(inner-10,inner+7,a)*smooth(outer+9,outer-4,a)*smooth((side>0?812:776),side>0?787:736,y)*max(thread,.7)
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
 if(roxy)for(let y=354;y<962;y++)for(let x=307;x<938;x++){
   const j=4*(y*N+x)
   if(pixels[j+2]>130&&raw[j]<97&&raw[j+1]<62&&raw[j+2]>raw[j+1])pixels[j]=255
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
   const z=shift+(d+cloth*.8+pinch*.84)*c
   const x=x0+s*(pinch*.44+cloth*.33)*(.88-.38*sideMix)
   const ao=1-.085*smooth(-.11,-.92,outer)*bell(h-551,241)
   const cuff=smooth(1070,1120,y)
   const armpit=smooth(209,369,h)*smooth(1095,868,h)*smooth(-.68,-1,outer)
   const u0=x0-s*(4+smooth(390,980,y)*6)*smooth(.51,.97,abs(s))+side*armpit*(a-i)*.04
   const u=u0*(1-cuff)+cuff*(side*(a+i)*.5+(a-i)*.5*(s*.5+Math.asin(s)*.26))
   return [x,y,z,c,sideMix,profile,ao,0,u]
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
 [228,477,470,474,140],[244,544,540,545,144],[263,618,611,619,155],
 [285,682,671,683,164],[305,745,739,747,178],[326,809,806,811,195],
 [350,885,861,884,215],[363,918,876,920,226],[368,939,879,940,231],
 [381,953,882,952,241],[395,970,894,972,265],[421,987,925,989,293],
 [446,1010,958,1012,312],[459,1042,1004,1039,324],
 [462,1082,1055,1085,326],[455,1114,1096,1118,316],
 [437,1148,1133,1147,304],[413,1175,1162,1176,282],
 [383,1192,1186,1193,264],[369,1197,1193,1197,249],
 [355,1189,1186,1186,233],[347,1166,1166,1166,224]
]
const shortRows=[
 [208,112,24,17,-.41],[207,132,48,43,-.5],[215,156,56,62,-.52],
 [223,187,68,72,-.54],[241,228,77,80,-.59],[266,278,82,85,-.62],
 [289,325,73,84,-.64],[294,338,72,84,-.67],[300,348,72,83,-.69],
 [303,356,71,82,-.71],[304,358,68,80,-.71],[303,356,66,78,-.71],
 [292,335,64,75,-.71],[284,315,63,74,-.71],[282,311,61,72,-.71],[276,305,1,1,-.71]
]
function frock(T,profile,high){
 return loft(T,dressRows,high?408:308,([w,front,side,back,depth],angle)=>{
   const s=sin(angle),c=cos(angle),l=abs(s)
   const top=smooth(247,153,front)
   const contour=side+((c>0?front:back)-side)*c*c
   const y0=contour+top*(neckline(c,front,side,back)-contour)
   const ruffle=smooth(928,988,front)
   const cloth=smooth(312,890,front)
   const folds=cloth*(sin(10*angle+.3)*6+cos(6*angle+front*.0016)*5)
   const pleat=ruffle*(sin(31*angle+.04*y0)*5+3*sin(47*angle-.015*y0)+cos(82*angle+.037*y0)*2.5)
   const x=(w+pleat+folds*.47)*s
   const y=y0+ruffle*(1.9*sin(53*angle)+4*cos(27*angle+.007*front)+3*sin(10*angle-.003*front))
   const rise=c>0?profile.ornament(x+627,y):0
   const z=(depth+folds+pleat*1.35)*Math.sign(c)*Math.pow(abs(c),.83+.17*top)-7*top*s*s
   const sl=(smooth(368,425,y)*smooth(.76,.998,l)+smooth(168,222,w)*smooth(220,106,y)*smooth(.8,1,l))*(1-.18*ruffle)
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
   return [x,y,z,c,sl,624-z,1-.08*smooth(-.2,-.85,outer)-.55*inner,0,u]
 })
}

// Круглые нити под верхним слоем пряжи. У каждой своё начало,
// длина, крутка и жёсткость. Тонкие незакреплённые концы выходят
// за общий контур, сохраняют толщину при взгляде строго сбоку.
function yarn(T,id,cream,high){
 const roxy=id===0,luna=id===1
 const positions=[],indices=[],attrs=[]
 const steps=high?74:55,cols=high?7:6
 const count=roxy?17:luna?8:13
 for(const side of [-1,1])for(let n=0;n<count;n++){
   const k=n/(count-1),seed=n*1.619+side*.8
   const start=roxy?298:luna?299:342
   const length=roxy?941-55*k:luna?(side>0?788:757)-k*9:cream?989-23*k:1015-8*k
   const end=length+10*sin(seed*3.1)+12*cos(seed*2.7)
   const size=(n%4===0?2.04:3.64)*(luna?.65:.92)
   const phase=2*PI*k+seed
   const radius=roxy?117:luna?85:121
   const lane=roxy?128+127*k:luna?100+70*k:129+98*k
   const base=positions.length/3
   for(let i=0;i<=steps;i++){
     const t=i/steps,h=start+(end-start)*t
     const roots=1-Math.pow(1-t,2.4)
     const a0=(radius+(k-.55)*(luna?39:56))
     const curve=roxy?51*bell(h-610,104)*(1-k):luna?7*bell(h-503,77):21*bell(h-629,144)*(1-k)
     let distance=a0+(lane-a0)*roots+3.1*sin(h*.015+seed)+curve
     if(roxy)distance-=28*max(0,k-.7)*smooth(490,855,h)*(side>0?1.4:.75)
     if(!luna&&!roxy)distance-=9*bell(h-410,55)
     const x=side*distance+3.4*sin(11*t+phase)+.9*sin(h*.052+phase)
     const depth=luna?121+.087*(h-240):154+.087*max(0,h-377)
     const width=luna?206+max(0,h-345)*.247:305+max(0,h-424)*.091
     const z0=depth*Math.pow(max(.08,1-(x/width)**2),luna?.41:.32)
     const z=z0+12+4*sin(phase)+5*cos(h*.009+seed)+(n%5===1?9:0)-16*bell(h-604,51)*(1-k)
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
 const luna=id===1, roxy=id===0
 const top=roxy?558:luna?453:cream?586:606
 const hem=roxy?666:luna?592:cream?728:745
 const rings=[[.05,top,9],[.16,top+14,11],[.55,top+(hem-top)*.53,18],
 [.93,hem-10,23],[1,hem-4,24],[.98,hem-1,22],[.9,hem-4,18],[.77,hem-12,9],[.5,hem-16,3]]
 return loft(T,rings,160,([open,h,d],a)=>{
   const s=sin(a),c=cos(a)
   const width=(luna?58:60)+open*(luna?43:roxy?75:70)
   const wave=(2.7*sin(a*22)+1.5*cos(31*a))*open
   const x=(width+wave)*s
   const y=h-open*s*s*(luna?23:roxy?37:30)+wave
   const base=luna?126+.078*(h-355):158+.085*(h-457)
   const z=base+(d+wave)*(luna?1.27:1.04)*c+2
   return [x,y,z,c,open,0,1,1,x*.94]
 })
}

// Вуаль фатина образована тремя рядами свободных складок вокруг подола.
// Слои вшиты на разной высоте и расходятся по краю при повороте.
function netting(T,high){
 const positions=[],attrs=[],indices=[]
 const cols=high?672:480, rows=12
 for(let layer=0;layer<5;layer++){
   const base=positions.length/3
   for(let j=0;j<=rows;j++)for(let q=0;q<cols;q++){
     const a=TAU*q/cols,s=sin(a),c=cos(a),t=j/rows
     const seed=layer*3.121
     const pitch=a*76+.6*cos(29*a)+seed
     const fan=12*sin(pitch+2*t)+7*cos(2*pitch+t)+6*cos(35*a+seed)
     const open=(1+.21*sin(31*a+seed))*(.36+.64*t)
     const drop=[-108,9,129,-58,81][layer]
     const r=[40,99,55,81,81][layer]
     const y=1046+t*drop+open*(fan+sin(a*14+seed)*9)-29*s*s
     const flutter=open*(12*sin(29*a+seed+1.4*t)+fan*.8)
     const bulge=36+(r-36)*t+flutter*(1.-.41*s*s)
     const x=(357+bulge)*s
     const z=(220+bulge)*c
     positions.push(x/100,(625-y)/100,z/100)
     attrs.push(c,layer,1055+83*sin(a*22+seed)*t+drop*.26,t,0,305*sin(a*2.0+seed))
     if(j){
       const u=base+(j-1)*cols+q,v=base+(j-1)*cols+(q+1)%cols
       indices.push(u,u+cols,v,u+cols,v+cols,v)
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
 const cloth=new T.Vector4(),trim=new T.Vector4()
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
 uniform float part,design,cream;
 uniform sampler2D pieceMap;
 varying vec3 local,normalRest,cam;
 varying vec4 vCloth;
 varying float rise;
 float dollEnd(){return design<.5?930.:(design<1.5?785.:1024.-32.*cream);}
 float waistband(){return design<.5?536.:(design<1.5?448.:599.-18.*cream);}
 float dollHem(){return design<.5?676.:(design<1.5?605.:755.-17.*cream);}
 float strand(float x,float y){
   float t=smoothstep(344.,dollEnd()+52.,y);
   float tips=smoothstep(500.,dollEnd(),y);
   float phase=sin(.043*x-.006*y)+.46*sin(x*.085+.01*y);
   float secondary=mix(trim.y,trim.w,clamp(.24+.20*phase,0.,.66));
   return t*(mix(trim.x,secondary,tips)*(.95+.06*phase)+.055*trim.w);
 }
 // Под свободными прядями лежит чистый трикотаж. Переход захватывает
 // также исходную тень от пряжи, а новая тень следует за движением.
 float clearCloth(float x,float h){
   float ax=abs(x);
   float lift=design<.5?675.:(design<1.5?605.:745.-16.*cream);
   float lengthY=dollEnd();
   float inside=design<.5?71.:(design<1.5?44.:65.);
   float outside=design<.5?291.:(design<1.5?200.:262.);
   float clean=smoothstep(inside-5.,inside+16.,ax)*(1.-smoothstep(outside,outside+31.,ax));
   clean*=smoothstep(lift-4.,lift+24.,h)*(1.-smoothstep(lengthY+24.,lengthY+66.,h));
   float width=design<.5?168.:(design<1.5?99.:152.);
   float top=smoothstep(361.,505.,h)*smoothstep(width-4.,width+16.,ax);
   top*=(1.-smoothstep(outside,outside+30.,ax))*(1.-smoothstep(lengthY+24.,lengthY+66.,h));
   return max(clean,top);
 }
 float skirtFall(float y){
   return smoothstep(waistband(),dollHem(),y);
 }
`
const vertex=shared+`
  attribute vec4 cloth;
  attribute vec2 detail;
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
    rise=detail.x;
    local=vec3(detail.y,h,p.z);
    normalRest=normal;
    float angle=swing.z*t*.5;
    if(part<.5||part>5.5){
      if(part<.5&&p.z>0. && ax<323. && h>183. && h<1064.){
        vec4 mask=texture2D(pieceMap,vec2(detail.y+627.,h)/1254.);
        float pull=max(smoothstep(.46,.93,mask.r)*smoothstep(355.,517.,h),smoothstep(.46,.93,mask.g)*smoothstep(waistband()+22.,dollHem()-20.,h));
        p.z+=rise*(1.-max(pull,clearCloth(detail.y,h)));
      }
      if(dress){
        float fall=smoothstep(386.,1150.,h);
        if(part>5.5)fall*=1.+.115*cloth.w*sin(2.+cloth.y*2.7);
        float frill=smoothstep(895.,1150.,h);
        float around=atan(p.x,p.z);
        angle+=swing.w*fall*fall*.8;
        float drag=fall*(.8*abs(swing.w)+.4*abs(swing.z));
        float flutter=frill*(sin(7.*around+.014*h)*swing.w+cos(13.*around)*swing.z);
        p.xz*=1.+.119*drag+.062*flutter;
        p.y+=frill*(22.*drag+36.*flutter)+fall*side*swing.w*11.;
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
      float dx=f*(dress?120.:169.);
      float lift=abs(f)*(64.+18.*comb);
      // Свободные концы описывают дугу, оставаясь снаружи трикотажа.
      p.z+=(part==4.?0.:relief+2.6)+lift+max(0.,-side*dx)*.49;
      p.x+=dx;
      p.y+=.49*dx*dx/max(215.,h-322.)+2.7*f*comb;
      p.z+=hang*(trim.w-trim.y)*17.;
    }else{
      float fall=skirtFall(h);
      float w=trim.z;
      float crease=sin(.104*x+.009*h);
      float flare=fall*(dress?32.:design<.5?22.:26.);
      float relief=13.+flare+fall*(4.4*crease+2.1*cos(x*.17));
      p.z+=(part==5.?0.:max(relief,rise)+2.)+fall*(abs(w)*39.+w*side*26.);
      p.x+=fall*w*(dress?73.:92.);
      p.y+=fall*(w*x*.28+abs(w)*(15.+5.*crease));
    }
    p.xz=turn(p.xz,angle);
    vec4 view=modelViewMatrix*vec4(p*.01,1.);
    cam=view.xyz;
    gl_Position=projectionMatrix*view;
  }
`
const fragment=shared+`
 uniform sampler2D faceMap,backMap,sleeveMap;
 void main(){
   float y=local.y, x=local.x, ax=abs(x);
   bool dress=design>.5&&design<1.5;
   bool sleeve=part>.5&&part<1.5;
   float turn=vCloth.x;
   float fb=smoothstep(-.18,.18,turn);
   float cuff=smoothstep(1087.,1123.,y);
   float collar=(1.-smoothstep(122.,204.,y))*(1.-smoothstep(148.,230.,ax));
   float shoulder=(1.-smoothstep(205.,298.,y))*smoothstep(175.,245.,ax);
   float sl=mix(vCloth.y,1.-smoothstep(0.,85.,abs(local.z)),shoulder);
   float vy=y;
   if(!dress){
     // Разворачиваем резинку вокруг манжеты до самого подворота. Тёмное
     // отверстие на плоском снимке не проецируется на обратную сторону.
     vy=mix(y,1106.+(y-1106.)*(sleeve?.76:.85),cuff);
     if(sleeve)sl*=1.-cuff;
   }else{
     sl=vCloth.y;
     shoulder=0.;
   }
   vec2 xy=vec2(627.+x,vy);
   vec2 uv=xy/1254.;
   float profile=mix(vCloth.z,627.-local.z,shoulder);
   float remap=dress?74.*smoothstep(851.,903.,y)*(1.-smoothstep(903.,1090.,y))*(1.-smoothstep(.04,.48,abs(turn))):0.;
   vec3 front=texture2D(faceMap,uv).rgb;
   vec3 back=texture2D(backMap,uv).rgb;
   vec3 arm=texture2D(sleeveMap,vec2(profile,vy+remap)/1254.).rgb;
   vec3 fabric=mix(mix(back,front,fb),arm,sl);
   vec4 layer=texture2D(pieceMap,uv);
   vec3 n=normalize(cross(dFdx(cam),dFdy(cam)));
   vec3 key=normalize(vec3(-.57,.82,.87));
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
     vec3 wool=design<.5?blue:(design<1.5?moon:vanilla);
     gl_FragColor=vec4(clamp(wool*yarn+vec3(.011*twine),0.,1.),1.);
     return;
   }
   if(part==5.){
     fabric=front;
     f=.84+.12*max(0.,dot(n,key))-.16*edge;
   }else if(part==6.){
     vec3 gauze=texture2D(faceMap,vec2(x+627.,vCloth.z)/1254.).rgb;
     gl_FragColor=vec4(gauze*(.95+.08*max(0.,dot(n,key))),.31+.18*vCloth.w);
     return;
   }else if(part>1.5){
     float alpha=part<2.5?layer.r:layer.g;
     if(alpha<.37)discard;
     fabric=front;
     if(!gl_FrontFacing)f*=.79;
   }else{
     if(!sleeve && turn>0. && ax<326. && y>265. && y<1110.){
       float remove=max(smoothstep(.47,.81,layer.r)*smoothstep(355.,465.,y),
                        smoothstep(.47,.85,layer.g)*smoothstep(waistband()+18.,dollHem()-13.,y));
       float dx=strand(x,y)*(dress?120.:169.);
       vec2 offset=vec2(dx+6.,9.)/1254.;
       float hanging=texture2D(pieceMap,uv-offset).b;
       vec2 skirt=vec2(trim.z*88.*skirtFall(y)+4.,10.)/1254.;
       float lace=texture2D(pieceMap,uv-skirt).a;
       float continuity=1.-smoothstep(22.,59.,abs(y-dollHem()));
       vec3 under=back;
       if(continuity>0.&&ax<(dress?35.:55.)){
         float from=dollHem()+(design<.5?17.:(design<1.5?19.:9.));
         under=mix(under,texture2D(faceMap,vec2(uv.x,from/1254.)).rgb,continuity);
       }
       remove=max(remove,clearCloth(x,y));
       fabric=mix(fabric,under,remove);
       float shadow=(hanging*(.147+.078*remove)+lace*.15);
       f*=1.-shadow*(1.-smoothstep(7.,23.,rise)*.55);
     }
     if(!dress){
       float seam=smoothstep(1198.,1217.,y);
       f*=1.-(sleeve?.085:.077)*seam;
       if(sleeve){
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
         f=.956-.11*smoothstep(51.,173.,ax)-.1*smoothstep(109.,184.,y);
       }else f=sleeve?.42:.69;
     }
   }
   vec3 color=fabric*f+vec3(.008,.006,.008)*edge*edge;
   gl_FragColor=vec4(clamp(color,0.,1.),1.);
 }
`

async function makeShirt(canvas,context){
 const T=window.THREE
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
 const scene=new T.Scene(),group=new T.Group()
 const camera=new T.OrthographicCamera(-7,7,7,-7,.1,80)
 camera.position.set(0,0,22)
 camera.lookAt(0,0,0)
 const aniso=min(4,renderer.capabilities.getMaxAnisotropy())
 const physics=pendulums(T)
 const common={
   faceMap:{value:null},backMap:{value:null},sleeveMap:{value:null},pieceMap:{value:null},
   design:{value:0},cream:{value:0},swing:{value:physics.cloth},trim:{value:physics.trim}
 }
 const materials=[0,1,2,3,4,5,6].map(part=>new T.ShaderMaterial({
   vertexShader:vertex,fragmentShader:fragment,
   uniforms:{...common,part:{value:part}},side:part===4?T.FrontSide:T.DoubleSide,
   transparent:part===6,depthWrite:part!==6,forceSinglePass:true
 }))
 const high=innerWidth>700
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
   if(!textures.has(key))textures.set(key,open(key).then(img=>clothTexture(T,img,aniso,cream,luna)))
   return textures.get(key)
 }
 let version=0,displayed=-1
 async function dress(){
   const index=targetColor,token=++version
   const {asset,tone,id}=looks[index]
   const cream=tone==='vanilla',luna=tone==='luna'
   stage.setAttribute('aria-busy','true')
   const [face,back,arm,main,rear,sleeves,pattern]=await Promise.all([
      texture(asset,cream,luna),texture('knit-'+tone,cream,luna),texture('arm-'+tone,cream,luna),
      luna?relief('item-1',3):id===0?relief('item-0',1):relief('item-2-berry',2),
      luna?null:relief('knit-pink'),luna?null:relief('arm-pink'),open(asset)
   ])
   if(token!==version)return
   const mask=pieces(T,pattern,id,cream)
   const prev=looks[displayed]
   const same=prev&&prev.id===id&&id===0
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
     if(!group.parent)scene.add(group)
   }
   common.pieceMap.value?.dispose()
   common.pieceMap.value=mask
   common.faceMap.value=face
   common.backMap.value=back
   common.sleeveMap.value=arm
   common.design.value=id
   common.cream.value=Number(cream)
   displayed=index
   decoded.clear()
   stage.dataset.look=index
   stage.removeAttribute('aria-busy')
 }
 do{await dress()}while(displayed!==targetColor)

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
   if((!visible&&appeared)||document.hidden||get('#panel').open)return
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
   manual()
   dragging=true
   point={x:e.clientX,y:e.clientY,t:e.timeStamp}
   stage.setPointerCapture(e.pointerId)
 })
 stage.addEventListener('pointermove',e=>{
   if(!dragging||!e.isPrimary)return
   const dx=e.clientX-point.x,dy=e.clientY-point.y
   const da=dx*TAU/(stage.clientWidth*1.25)
   const dt=max(10,e.timeStamp-point.t)
   yaw+=da;pitch=min(.26,max(-.26,pitch+dy*.006))
   omega=prefers.matches?0:min(4,max(-4,da*1e3/dt))
   point={x:e.clientX,y:e.clientY,t:e.timeStamp}
   start()
 })
 function end(e){
   if(!dragging)return
   dragging=false
   if(e.timeStamp-point.t>80||e.type==='pointercancel')omega=0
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
   dress().then(()=>{
     if(!prefers.matches)canvas.animate([{opacity:.74,scale:'.987'},{opacity:1,scale:'1'}],{duration:380,easing:'ease-out'})
     start()
   })
 }}
}
})()
