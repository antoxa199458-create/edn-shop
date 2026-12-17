(()=>{
'use strict'
const $=(s,el=document)=>el.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const ease='cubic-bezier(.16,1,.3,1)', flow='cubic-bezier(.71,0,.2,1)'
const animate=(el,keys,duration,delay=0,easing=ease)=>{
  if(reduce.matches||!el?.animate)return null
  return el.animate(keys,{duration,easing,delay,fill:'backwards'})
}
const header=$('#header'),cover=$('#cover'),shots=$$('.cover-shot'),hotspot=$('#hotspot')
const covers=[['Свитшот «Рокси»',0,0,'#fcdae3'],['Платье «Луна»',1,0,'#ffefbe'],['Свитшот «Рокси»',0,1,'#dedffe']]
let slide=0,coverLock=false
function turn(direction){
 if(coverLock)return
 const old=shots[slide]
 slide=(slide+direction+3)%3
 const current=shots[slide]
 const [name,id,c,color]=covers[slide]
 cover.dataset.slide=slide
 cover.style.setProperty('--slide',slide)
 $('meta[name=theme-color]').content=color
 old.classList.remove('active');old.setAttribute('aria-hidden','true')
 current.classList.add('active');current.setAttribute('aria-hidden','false')
 hotspot.dataset.buy=id;hotspot.dataset.variant=c
 hotspot.setAttribute('aria-label','Смотреть '+name.toLowerCase())
 $('strong',hotspot).textContent=name
 $('#current-cover').textContent='0'+(slide+1)
 cover.dispatchEvent(new CustomEvent('foilshift',{detail:direction}))
 if(reduce.matches)return
 coverLock=true
 animate(old,[{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${-direction*12}%) rotate(${-direction*5}deg) scale(.93)`}],600,0,flow)
 animate(current,[{opacity:0,transform:`translateX(${direction*15}%) rotate(${direction*7}deg) scale(1.09)`},{opacity:1,transform:'none'}],850,100)
 animate(hotspot,[{opacity:0,scale:.4},{opacity:1,scale:1}],550,540)
 animate($('.rays'),[{opacity:0,scale:.3},{opacity:1,scale:1}],590,490)
 animate($('#current-cover'),[{opacity:0,transform:'translateY(50%)'},{opacity:1,transform:'none'}],500)
 setTimeout(()=>coverLock=false,770)
}
$$('[data-cover]').forEach(b=>b.addEventListener('click',()=>turn(+b.dataset.cover)))
function swipe(el,cb){
 let x,y,active=false
 el.addEventListener('pointerdown',e=>{
   if(e.target.closest('button,a')||!e.isPrimary||e.button!==0)return
   x=e.clientX;y=e.clientY;active=true
   el.setPointerCapture(e.pointerId)
 })
 el.addEventListener('pointercancel',()=>active=false)
 el.addEventListener('pointerup',e=>{
  if(!active)return
  active=false
  const dx=e.clientX-x
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(e.clientY-y)*1.25)cb(dx>0?-1:1)
 })
}
swipe($('.visual'),turn)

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
 image=(image+dir+frames.length)%frames.length
 moving=!reduce.matches
 for(const [i,el] of frames.entries()){
   const before=getComputedStyle(el).transform
   const pos=(i-image+3)%3
   const isFront=+el.dataset.pos===0
   el.dataset.pos=pos
   el.setAttribute('aria-hidden',pos!==0)
   const after=getComputedStyle(el).transform
   if(isFront){
    animate(el,[{transform:before,zIndex:4},{transform:`translate(${dir*-63}%,-10%) rotate(${dir*-22}deg) scale(.94)`,zIndex:4,offset:.46},{transform:`translate(${dir*-59}%,-8%) rotate(${dir*-18}deg) scale(.9)`,zIndex:1,offset:.5},{transform:after,zIndex:1}],770,0,flow)
   }else animate(el,[{transform:before},{transform:after}],760,0,flow)
 }
 caption()
 animate(text,[{opacity:0,transform:'translateY(17px)'},{opacity:1,transform:'none'}],540,120)
 animate($('.frame-mark'),[{rotate:'0deg'},{rotate:'-16deg'},{rotate:'0deg'}],940)
 animate($('.frame-heart'),[{scale:1},{scale:1.28},{scale:1}],710)
 setTimeout(()=>moving=false,760)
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
 ['Второй образ','Смени сиреневую пачку на голубое платье. Добавь корону со светлыми прядями — и Луна готова к зимнему балу.']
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
  animate(header,[{opacity:0,transform:'translateY(-12px)'},{opacity:1,transform:'none'}],690)
  animate($('.cover-photos'),[{opacity:.64,transform:'translateY(2.4%) scale(1.045)'},{opacity:1,transform:'none'}],1220)
  animate($('.copy .kicker'),pop,670,60)
  animate($('.big-type'),[{opacity:.1,clipPath:'inset(0 0 100% 0)',translate:'0 .22em'},{opacity:1,clipPath:'inset(0 0 -12% 0)',translate:'0 0'}],800,35)
  animate($('.lettering'),[{clipPath:'inset(-50% 110% -50% -30%)'},{clipPath:'inset(-50% -30% -50% -30%)'}],850,205,'cubic-bezier(.45,0,.1,1)')
  ;['.lead','.copy>.pill','.cover-bottom','#hotspot'].forEach((s,i)=>animate($(s),[{translate:'0 14px',opacity:0},{translate:'0 0',opacity:1}],700,225+i*80))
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
let last=0,id=0
function scroll(){
 id=0
 const y=Math.max(0,scrollY)
 header.classList.toggle('solid',y>60)
 if(Math.abs(last-y)>5){
    header.classList.toggle('away',y>cover.offsetHeight*.82&&y>last&&!header.matches(':focus-within'))
    last=y
 }
 if(reduce.matches)return
 if(y<cover.offsetHeight+80){
   const ratio=y/cover.offsetHeight
   $('.cover-photos').style.translate='0 '+ratio*12+'%'
   $('.foil.heart').style.translate='0 '+(-ratio*56)+'%'
   $('.foil.star').style.translate='0 '+(-ratio*25)+'%'
 }
 const b=look.getBoundingClientRect()
 if(b.top<innerHeight&&b.bottom>0){
   const n=(b.top+b.height*.5-innerHeight*.5)/innerHeight
   $('.frame-heart').style.translate='0 '+n*53+'%'
   $('.frame-mark').style.rotate=n*32+'deg'
 }
}
scroll()
addEventListener('scroll',()=>{if(!id)id=requestAnimationFrame(scroll)},{passive:true})
addEventListener('resize',()=>{if(!id)id=requestAnimationFrame(scroll)},{passive:true})
header.addEventListener('focusin',()=>header.classList.remove('away'))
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

