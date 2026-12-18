(()=>{
'use strict'
const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>Array.from(el.querySelectorAll(s))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const mobile=matchMedia('(pointer:coarse), (max-width:760px)')
const ease='cubic-bezier(.16,1,.3,1)', flow='cubic-bezier(.71,0,.2,1)'
const animate=(el,keys,duration,delay=0,easing=ease)=>{
  if(reduce.matches||!el?.animate)return null
  return el.animate(keys,{duration,easing,delay,fill:'backwards'})
}
const header=$('#header'),cover=$('#cover'),shots=$$('.cover-shot')
let slide=0,coverLock=false
function turn(direction){
 if(coverLock)return
 const old=shots[slide]
 slide=(slide+direction+shots.length)%shots.length
 const current=shots[slide]
 cover.dataset.slide=slide
 cover.style.setProperty('--slide',slide)
 $('meta[name=theme-color]').content=getComputedStyle(current).getPropertyValue('--wash').trim()
 old.classList.remove('active');old.setAttribute('aria-hidden','true')
 current.classList.add('active');current.setAttribute('aria-hidden','false')
 $('#current-cover').textContent='0'+(slide+1)
 const speed=mobile.matches?.68:1
 cover.dispatchEvent(new CustomEvent('foilshift',{detail:{slide,direction,speed}}))
 resetCountdown()
 if(reduce.matches)return
 coverLock=true
 // Фото и фон раскрываются одним слоем со стороны перелистывания.
 const origin=direction>0?'100% 69%':'0% 69%'
 animate(old,[{opacity:1},{opacity:1}],760*speed)
 animate(current,[{clipPath:`circle(0% at ${origin})`},{clipPath:`circle(145% at ${origin})`}],755*speed,0,flow)
 animate($('img',current),[{transform:'scale(1.067)'},{transform:'none'}],920*speed,225*speed)
 animate($('.rays'),[{opacity:0,scale:.3},{opacity:1,scale:1}],590*speed,490*speed)
 animate($('#current-cover'),[{opacity:0,transform:'translateY(50%)'},{opacity:1,transform:'none'}],500)
 setTimeout(()=>coverLock=false,770*speed)
}
// Кольцо и автопереход используют одну шкалу времени. Ручной переход
// начинает полный интервал, даже если его сделали в последний момент.
const play=$('#cover-play'),dialogs=[$('#panel'),$('#lightbox')]
const countdown=$('.elapsed',play).animate([{strokeDashoffset:100},{strokeDashoffset:0}],6000)
countdown.cancel()
let paused=reduce.matches,ready=false,visible=false,holding=false
const shopping=$$('[data-order]')
const hover=matchMedia('(hover:hover) and (pointer:fine)')
function updateCountdown(){
 const choosing=shopping.some(el=>el.matches(':focus-visible')||(hover.matches&&el.matches(':hover')))
 const run=ready&&visible&&!paused&&!document.hidden&&!holding&&!choosing&&!dialogs.some(d=>d.open)
 if(run){
   if(countdown.playState!=='running')countdown.play()
 }else if(countdown.playState==='running')countdown.pause()
}
function resetCountdown(){
 countdown.cancel()
 updateCountdown()
}
function setPaused(value){
 paused=value
 play.toggleAttribute('data-paused',paused)
 play.setAttribute('aria-label',paused?'Включить смену обложек':'Приостановить смену обложек')
 $('#current-cover').setAttribute('aria-live',paused?'polite':'off')
 updateCountdown()
}
countdown.onfinish=()=>{if(countdown.playState==='finished')turn(1)}
play.addEventListener('click',()=>setPaused(!paused))
reduce.addEventListener('change',()=>setPaused(reduce.matches))
setPaused(paused)
play.hidden=false
Promise.all(shots.map(s=>$('img',s).decode().catch(()=>{}))).then(()=>{ready=true;updateCountdown()})
new IntersectionObserver(([entry])=>{
 visible=entry.intersectionRatio>=.45
 updateCountdown()
},{threshold:.45}).observe(cover)
const dialogWatch=new MutationObserver(updateCountdown)
for(const dialog of dialogs)dialogWatch.observe(dialog,{attributes:true,attributeFilter:['open']})
document.addEventListener('visibilitychange',updateCountdown)
for(const el of shopping){
 for(const type of ['pointerenter','pointerleave','focus','blur'])el.addEventListener(type,updateCountdown)
}
document.addEventListener('pointerdown',e=>{
 if(e.isPrimary&&e.target.closest('#cover,[data-order]')){holding=true;updateCountdown()}
},{passive:true})
function release(e){
 if(holding&&e.isPrimary){holding=false;updateCountdown()}
}
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,release,{passive:true})
window.addEventListener('blur',()=>{holding=false;updateCountdown()})
$$('[data-cover]').forEach(b=>b.addEventListener('click',()=>turn(+b.dataset.cover)))
function swipe(el,cb,surface=el){
 // Сдвиг под пальцем только после определения горизонтального жеста.
 // Вертикальную прокрутку и масштабирование оставляем браузеру.
 let start=null,offset=0,settle
 el.addEventListener('pointerdown',e=>{
   if(e.target.closest('button,a')||!e.isPrimary||e.button!==0)return
   start={x:e.clientX,y:e.clientY,id:e.pointerId,time:e.timeStamp}
   el.setPointerCapture(e.pointerId)
 })
 el.addEventListener('pointermove',e=>{
   if(start?.id!==e.pointerId||reduce.matches)return
   const dx=e.clientX-start.x,dy=e.clientY-start.y
   if(!offset&&(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.25))return
   settle?.cancel()
   offset=42*Math.tanh(dx/126)
   surface.style.transform='translate3d('+offset+'px,0,0)'
 },{passive:true})
 function end(e){
   if(start?.id!==e.pointerId)return
   const dx=e.clientX-start.x,dy=e.clientY-start.y
   const threshold=e.timeStamp-start.time<210?24:40
   start=null
   if(offset){
     const from=surface.style.transform
     surface.style.transform=''
     settle=animate(surface,[{transform:from},{transform:'none'}],410)
     offset=0
   }
   if(e.type==='pointerup'&&Math.abs(dx)>threshold&&Math.abs(dx)>Math.abs(dy)*1.25)cb(dx>0?-1:1)
 }
 ;['pointerup','pointercancel','lostpointercapture'].forEach(type=>el.addEventListener(type,end))
}
swipe($('.cover-tools'),turn,$('.cover-photos'))

const look=$('#lookbook'),frames=$$('.frame'),text=$('#look-text')
const stories=[
  ['Первая гастроль','Чёрная косуха поверх свитшота, очки на нос. Микрофон можно сделать из расчёски.','Свитшот «Рокси»',0,1],
  ['На сладкое','На платье — облако фатина, в руках — зефир. Серебряные туфли ловят последние лучи солнца.','Платье «Луна»',1,0],
  ['Классики','Леопардовая юбка взлетает в прыжке. На одной ноге нужно доскакать до десятки и обратно.','Свитшот «Рокси»',0,1]
]
let image=0,moving=false
function caption(){
 const [name,desc,item,id,c]=stories[image]
 text.innerHTML=`<h3>${name}</h3><p>${desc}</p><button class="text-link" data-buy="${id}" data-variant="${c}">${item} <svg class="icon"><use href="#i-up"/></svg></button>`
 look.style.setProperty('--slide',image)
 $('#current-look').textContent='0'+(image+1)
}
caption()
function flip(dir){
 if(moving)return
 const front=frames[image]
 const transforms=()=>frames.map(el=>getComputedStyle(el).transform)
 const from=transforms()
 const duration=mobile.matches?540:770
 image=(image+dir+frames.length)%frames.length
 moving=!reduce.matches
 for(const [i,el] of frames.entries()){
   const pos=(i-image+3)%3
   el.dataset.pos=pos
   el.setAttribute('aria-hidden',pos!==0)
 }
 const to=transforms()
 for(const [i,el] of frames.entries()){
   if(el===front){
    animate(el,[{transform:from[i],zIndex:4},{transform:`translate(${dir*-63}%,-10%) rotate(${dir*-22}deg) scale(.94)`,zIndex:4,offset:.46},{transform:`translate(${dir*-59}%,-8%) rotate(${dir*-18}deg) scale(.9)`,zIndex:1,offset:.5},{transform:to[i],zIndex:1}],duration,0,flow)
   }else animate(el,[{transform:from[i]},{transform:to[i]}],duration,0,flow)
 }
 caption()
 animate(text,[{opacity:0,transform:'translateY(17px)'},{opacity:1,transform:'none'}],540,120)
 animate($('.frame-mark'),[{rotate:'0deg'},{rotate:'-16deg'},{rotate:'0deg'}],940)
 animate($('.frame-heart'),[{scale:1},{scale:1.28},{scale:1}],710)
 if(moving)setTimeout(()=>moving=false,duration)
}
$$('[data-look]').forEach(b=>b.addEventListener('click',()=>flip(+b.dataset.look)))
swipe($('.deck'),flip)
document.addEventListener('keydown',e=>{
 if($('#panel').open||$('#lightbox').open||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('#studio'))return
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
 const dir=e.key==='ArrowRight'?1:-1
 for(const [node,fn] of [[cover,turn],[look,flip]]){
    const box=node.getBoundingClientRect()
    if(box.top<innerHeight*.45&&box.bottom>innerHeight*.55){e.preventDefault();fn(dir);break}
 }
})
const notes=[
 [$('#pin-title').textContent,$('#pin-desc').textContent],
 ['Юбка из фатина','У Луны есть своя пышная пачка. В её складках спрятаны блёстки, а на лифе сверкает маленький единорог.'],
 ['Знакомься, Снежа','Смени сиреневую пачку на голубой наряд, добавь светлые пряди и корону. Снежа готова к зимнему балу!']
]
let pin=0
function showNote(i){
 pin=i
 $$('.detail-pins button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
 $('#pin-title').textContent=notes[i][0]
 $('#pin-desc').textContent=notes[i][1]
 $('#pin-count').textContent='0'+(i+1)+' / 03'
 for(const el of [$('#pin-title'),$('#pin-desc')])animate(el,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],480)
}
$$('[data-pin]').forEach(b=>b.addEventListener('click',()=>showNote(+b.dataset.pin)))
$('.note-arrow').addEventListener('click',()=>showNote((pin+1)%3))
$$('.faq details').forEach(el=>el.addEventListener('toggle',()=>{
 if(!el.open)return
 $$('.faq details[open]').forEach(other=>{if(other!==el)other.open=false})
 animate($('p',el),[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],430)
}))

// Входная анимация без заставки. При возврате по истории виден сразу нужный разворот.
if(scrollY<100&&!location.hash&&!reduce.matches){
  const pop=[{transform:'translateY(26px)',opacity:0},{transform:'none',opacity:1}]
  animate(header,[{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}],530)
  animate($('.cover-shot.active img'),[{opacity:.64,transform:'translateY(2.4%) scale(1.045)'},{opacity:1,transform:'none'}],1220)
  animate($('.copy .kicker'),pop,670,60)
  animate($('.big-type'),[{opacity:.1,clipPath:'inset(0 0 100% 0)',translate:'0 .22em'},{opacity:1,clipPath:'inset(0 0 -12% 0)',translate:'0 0'}],800,35)
  animate($('.lettering'),[{clipPath:'inset(-50% 110% -50% -30%)'},{clipPath:'inset(-50% -30% -50% -30%)'}],850,205,'cubic-bezier(.45,0,.1,1)')
  ;['.lead','.copy>.pill','.cover-bottom'].forEach((s,i)=>animate($(s),[{translate:'0 14px',opacity:0},{translate:'0 0',opacity:1}],700,225+i*80))
  $$('.foil').forEach((s,i)=>animate(s,[{opacity:0,scale:.37,rotate:'-40deg'},{opacity:1,scale:1,rotate:'0deg'}],1070,160+i*125))
}
const observer=new IntersectionObserver(entries=>{
 entries.forEach(({target:t,isIntersecting})=>{
  if(!isIntersecting||t.hidden||getComputedStyle(t).display==='contents')return
  observer.unobserve(t)
  if(t.classList.contains('in'))return
  const stagger=t.classList.contains('card')?Number(t.id.slice(-1))*90:0
  animate(t,[{opacity:0,transform:'translateY(40px)'},{opacity:1,transform:'none'}],900,stagger)
 })
},{threshold:.04})
$$('.rise,.detail,.deck,.questions .faq,.signature svg').forEach(t=>observer.observe(t))
const dock=$('.page-actions'),up=$('.to-top'),floating=$('[data-order]',dock),primary=$('[data-order]',header)
const photos=$('.cover-photos'),heart=$('.foil.heart'),star=$('.foil.star'),doodle=$('.frame-heart'),mark=$('.frame-mark')
let height,coverH,lookY,lookH,maxY,dirty=true
let last=0,travel=0,away=false,topVisible=false,drift=0,frame=0,lastTime=0,idle=0
function schedule(){if(!frame)frame=requestAnimationFrame(scroll)}
function measure(){dirty=true;schedule()}
// Поднимаем кнопки над свободно расположенными элементами страницы только
// после остановки. Во время движения нет замеров отдельных карточек.
const controls='.filters,.favorite,.quick,.card-label button,.card-label p,.to-studio,.viewer-buttons,.studio-info,.palette,#try-on,.look .text-link,.look .pager,.detail-pins button,.note>div,.faq summary,.faq button,footer nav,.credits'
function clearControls(){
 let lift=0
 if(topVisible){
   const base=dock.offsetTop,h=dock.offsetHeight
   const right=dock.offsetLeft+dock.offsetWidth
   const left=away?dock.offsetLeft:right-up.offsetWidth
   const gap=6
   const rows=$$(controls,$('main')).map(el=>el.getBoundingClientRect())
     .filter(r=>r.height&&r.right>left-gap&&r.left<right+gap&&r.top<base+h+gap)
     .sort((a,b)=>b.top-a.top)
   // Если снизу не хватает лишь нескольких пикселей, достаточно сдвинуться к краю.
   const end=Math.max(0,...rows.map(r=>r.bottom+gap-base))
   if(end<=9)lift=-Math.ceil(end)
   for(const r of rows){
     if(r.bottom>base-lift-gap&&r.top<base+h-lift+gap)lift=Math.ceil(base+h-r.top+gap)
   }
 }
 dock.style.setProperty('--lift',-Math.min(lift,Math.floor(height*.23))+'px')
}
function rest(){
 idle=0
 clearControls()
 if(document.documentElement.classList.contains('swiping')){
   document.documentElement.classList.remove('swiping')
   document.dispatchEvent(new Event('edn:rest'))
 }
}
function positionActions(hide,showUp){
 if(away!==hide){
   away=hide
   header.classList.toggle('away',hide)
   primary.inert=hide
   floating.inert=!hide
 }
 if(topVisible!==showUp){
   topVisible=showUp
   up.inert=!showUp
 }
}
function scroll(time){
 frame=0
 if(document.documentElement.classList.contains('locked'))return
 const resized=dirty
 // Размеры не читаются повторно на каждом кадре свайпа.
 if(dirty){
   height=innerHeight
   coverH=cover.offsetHeight
   lookY=look.offsetTop
   lookH=look.offsetHeight
   maxY=Math.max(0,document.documentElement.scrollHeight-height)
   dirty=false
 }
 const y=Math.min(maxY,Math.max(0,scrollY)),dy=y-last
 const dt=Math.max(6,Math.min(50,time-lastTime))
 lastTime=time
 last=y
 if(dy)travel=dy*travel<0?dy:travel+dy
 if(dy||resized){
   if(dy&&mobile.matches)document.documentElement.classList.add('swiping')
   clearTimeout(idle)
   idle=setTimeout(rest,125)
 }
 const canFloat=y>Math.min(156,coverH*.23)
 const keep=header.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')
 const hide=!keep&&canFloat&&(away?travel>-32:travel>44)
 header.classList.toggle('solid',y>28)
 positionActions(hide,hide||y>Math.min(205,coverH*.3))
 if(reduce.matches){
   if(drift){drift=0;dock.style.removeProperty('--drift')}
   return
 }
 if(topVisible||drift){
   const target=Math.max(-5,Math.min(5,-dy/dt*3))
   drift+=(target-drift)*(1-Math.exp(-dt/70))
   if(Math.abs(drift)<.09)drift=0
   dock.style.setProperty('--drift',drift.toFixed(2)+'px')
   if(drift)schedule()
 }
 if(!dy&&!resized)return
 if(y<coverH+80){
   const ratio=y/coverH
   if(!mobile.matches)photos.style.translate='0 '+ratio*12+'%'
   heart.style.translate='0 '+(-ratio*56)+'%'
   star.style.translate='0 '+(-ratio*25)+'%'
 }
 if(lookY<y+height&&lookY+lookH>y){
   const n=(lookY-y+lookH*.5-height*.5)/height
   doodle.style.translate='0 '+n*53+'%'
   mark.style.rotate=n*32+'deg'
 }
}
const bounds=new ResizeObserver(measure)
$$('main > section').forEach(el=>bounds.observe(el))
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',measure,{passive:true})
addEventListener('pageshow',measure)
$('#panel').addEventListener('close',measure)
$('#rack').addEventListener('scrollend',clearControls)
document.addEventListener('click',e=>{
 if(e.target.closest('[data-filter],[data-swatch],[data-look],.note-arrow'))measure()
})
reduce.addEventListener('change',()=>{
 for(const el of [photos,heart,star,doodle])el.style.translate=''
 mark.style.rotate=''
 measure()
})
mobile.addEventListener('change',()=>{photos.style.translate='';measure()})
header.addEventListener('focusin',e=>{
 if(e.target.matches(':focus-visible')){travel=0;positionActions(false,topVisible)}
})
schedule()
if(matchMedia('(pointer:fine)').matches&&!reduce.matches){
 $$('main .pill,main .circle').forEach(b=>{
   b.addEventListener('pointermove',e=>{
     if(reduce.matches||matchMedia('(max-width:760px)').matches)return
     const r=b.getBoundingClientRect()
     const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
     b.style.transform=`translate(${x*.095}px,${y*.16}px)`
   })
   b.addEventListener('pointerleave',()=>b.style.transform='')
 })
}
})()

