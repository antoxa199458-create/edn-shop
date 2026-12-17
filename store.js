/* Данные выпуска. Цены, палитры и ростовка редактируются здесь. */
(()=>{
'use strict'
const prices = new Intl.NumberFormat('ru-RU')
const sizes=[104,110,116,122,128,134,140]
const pink=['Розовый','#ff5b9b']
const models=[
  {id:0,name:'Рокси',kind:'Свитшот',category:'sweat',price:5490,
   description:'У Рокси длинные синие волосы из пряжи, мягкое красное сердце и крошечные очки. Свободный свитшот с круглым воротом и мягкими манжетами.',
   variants:[{color:pink,images:['cover','detail-blue','item-0']},
             {color:['Чёрный','#201e23'],images:['cover-3','hop','rock','item-0-black']}]},
  {id:1,name:'Луна',kind:'Платье',category:'dress',price:6290,
   description:'Платье с коротким рукавом и пышной оборкой из фатина. У Луны два образа — сиреневая пачка с единорогом и голубой наряд с короной. Сменный комплект входит в набор.',
   variants:[{color:['Розовое','#fc5691'],images:['portrait-luna','detail-luna','cover-2','item-1']}]},
  {id:2,name:'Василиса',kind:'Свитшот',category:'sweat',price:5490,
   description:'Героиня из сказки в алом кокошнике и сапожках. Длинные светлые пряди так и хочется заплести в косу. Свитшот свободного кроя с эластичным поясом.',
   variants:[{color:['Ванильный','#ffe4ae'],images:['portrait-vanilla','item-2']},
             {color:pink,images:['portrait-berry','item-2-berry']}]}
]
const $=(s,el=document)=>el.querySelector(s)
const $$=(s,el=document)=>Array.from(el.querySelectorAll(s))
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`
const price=n=>prices.format(n)+' ₽'
const title=p=>p.kind+' «'+p.name+'»'
const asset=file=>'assets/'+file+'.webp'
// Карточки, 3D-примерочная и корзина используют один набор вариантов.
window.EDN_LOOKS=[models[0],models[2],models[1]].flatMap(p=>p.variants.map((v,c)=>({
 id:p.id,kind:p.kind,variant:c,name:p.name,price:price(p.price),color:v.color[0],hex:v.color[1],
 tone:p.id===1?'luna':v.color===pink?'pink':p.id===0?'black':'vanilla',asset:v.images.at(-1)
})))
const lightbox=$('#lightbox')
const drawer=$('#panel'), body=$('.panel-body'), topBar=$('.panel-top')
const pref=matchMedia('(prefers-reduced-motion: reduce)')
const currentColors=[0,0,0]
let panel='', prior='', saved=[], bag=[], timer,closing=false
try{
  const data=JSON.parse(localStorage.getItem('edn.issue.01')||'{}')
  if(Array.isArray(data.saved))saved=data.saved.filter(id=>Number.isInteger(id)&&models[id])
  if(Array.isArray(data.bag))bag=data.bag.filter(x=>x && Number.isInteger(x.id)&&models[x.id]?.variants[x.c]&&sizes.includes(x.h)&&Number.isInteger(x.q)&&x.q>0&&x.q<=99)
}catch{}
const money=()=>bag.reduce((s,x)=>s+models[x.id].price*x.q,0)
const count=()=>bag.reduce((s,x)=>s+x.q,0)
function sync(){
  try{localStorage.setItem('edn.issue.01',JSON.stringify({saved,bag}))}catch{}
  $('#bag-count').textContent=count()
  $('#saved-count').hidden=!saved.length
  $('#saved-count').textContent=saved.length
  $('.tools [data-panel="bag"]').setAttribute('aria-label','Корзина, товаров '+count())
  $$('[data-save]').forEach(btn=>{
    const active=saved.includes(+btn.dataset.save)
    btn.setAttribute('aria-pressed',active)
    btn.setAttribute('aria-label',(active?'Убрать из избранного — ':'Добавить в избранное — ')+title(models[+btn.dataset.save]))
  })
}
function notify(text){
 const note=$('#toast')
 clearTimeout(timer)
 note.textContent=text
 note.classList.add('show')
 timer=setTimeout(()=>note.classList.remove('show'),2100)
}
function heart(id){
 return `<button class="favorite" data-save="${id}">${icon('heart')}</button>`
}
const swatches=(p,c,where)=>`<div class="swatches">${p.variants.map(({color:[name,hex]},i)=>`<button aria-label="${name}" aria-pressed="${c===i}" data-swatch="${i}" data-where="${where}" data-id="${p.id}" style="--swatch:${hex}" class="swatch"></button>`).join('')}</div>`
function card(p){
 const c=currentColors[p.id],v=p.variants[c]
 return `<article class="card rise" data-cat="${p.category}" id="item-${p.id}">
  <div class="product-photo">
    <button class="card-open" aria-label="Смотреть ${title(p)}" data-buy="${p.id}" data-variant="${c}">
      <img class="flat" src="${asset(v.images.at(-1))}" alt="${title(p)}, ${v.color[0].toLowerCase()}" loading="lazy">
      <img class="worn" src="${asset(v.images[0])}" alt="" loading="lazy">
      <span class="quick">${icon('plus')}</span>
    </button>
    ${heart(p.id)}
  </div>
  <div class="card-label">
    <h3><button data-buy="${p.id}" data-variant="${c}">${title(p)}</button></h3>
    <p>${price(p.price)}</p>${swatches(p,c,'card')}
  </div></article>`
}
const rack=$('#rack')
rack.innerHTML=models.map(card).join('')
let lastActive=null
function show(name,title,content,back=false){
 if(closing)return
 if(!drawer.open){
    lastActive=document.activeElement
    const px=window.innerWidth-document.documentElement.clientWidth
    document.body.style.paddingRight=px+'px'
    document.documentElement.classList.add('locked')
    drawer.showModal()
 }
 panel=name
 drawer.dataset.page=name
 topBar.innerHTML=`${back?'<button class="tool prev" data-back aria-label="Назад">'+icon('right')+'</button>':''}<h2 id="panel-title">${title}</h2><button class="tool" data-close aria-label="Закрыть">${icon('close')}</button>`
 body.innerHTML=content
 body.scrollTop=0
 sync()
 const focus=$('[autofocus]',body)||$('[data-close]',topBar)
 focus.focus({preventScroll:true})
 if(!pref.matches)body.animate([{opacity:.15,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
}
function close(){
 if(!drawer.open||closing)return
 closing=true
 const finish=()=>{
  drawer.close()
  drawer.classList.remove('closing')
  document.documentElement.classList.remove('locked')
  document.body.style.paddingRight=''
  panel='';prior='';closing=false
  if(lastActive?.isConnected)lastActive.focus({preventScroll:true})
 }
 if(pref.matches){finish();return}
 drawer.classList.add('closing')
 setTimeout(finish,260)
}
drawer.addEventListener('cancel',e=>{e.preventDefault();close()})
drawer.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();close()}
})
drawer.addEventListener('click',e=>{if(e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)close()})
function blank(t,p){
 return `<div class="blank"><svg><use href="#i-love"/></svg><h3>${t}</h3><p>${p}</p>
  <a class="pill" href="#collection">К коллекции ${icon('next')}</a></div>`
}
function line(p,c=0){
 const v=p.variants[c]
 return `<div class="line"><button class="line-main" data-buy="${p.id}" data-variant="${c}">
  <img src="${asset(v.images[0])}" alt=""><span><strong>${title(p)}</strong><small>${v.color[0]}</small>${price(p.price)}</span>
  </button>${heart(p.id)}</div>`
}
let query=''
function search(){
 show('search','Поиск',`<label class="query">${icon('search')}<input type="search" placeholder="Вещь, цвет или имя куклы" aria-label="Поиск по коллекции" autofocus></label><div class="results" aria-live="polite"></div>`)
 const input=$('.query input')
 const normalize=s=>s.toLowerCase().replaceAll('ё','е').trim()
 const run=()=>{
  query=input.value
  const words=normalize(query).split(/\s+/).filter(Boolean)
  const rows=[]
  for(const p of models){
   const c=p.variants.findIndex(v=>{
    const text=normalize(title(p)+' '+v.color[0]+' '+(p.category==='sweat'?'свитшоты':'платья')+' '+p.description)
    return words.every(w=>text.includes(w))
   })
   if(c>=0)rows.push(line(p,c))
  }
  $('.results').innerHTML=rows.length?`<h3>${words.length?'Результаты':'Вся коллекция'}</h3>`+rows.join(''):blank('Ничего не нашли','Попробуйте «Рокси», «Луна» или «Василиса».')
  sync()
 }
 input.value=query;input.addEventListener('input',run);run()
}
function favorites(){
 show('favorites','Избранное',saved.length?saved.map(id=>line(models[id],currentColors[id])).join(''):blank('Здесь пока пусто','Нажмите на сердечко у вещи, чтобы отложить её.'))
}
function menu(){
 show('menu','Меню',`<nav>${[['collection','Коллекция'],['studio','Примерочная 360°'],['lookbook','Лукбук'],['about','О бренде'],['help','Покупателям']].map(([id,t])=>`<a href="#${id}">${t} ${icon('up')}</a>`).join('')}</nav><p class="menu-note">E.D.N. &nbsp;·&nbsp; Выпуск № 01</p>`)
}
let chosen={id:0,c:0,h:null,photo:0}
function product(id,c=0,h=null,photo=0){
 if(!['product','sizes'].includes(panel))prior=panel
 chosen={id,c,h,photo}
 const p=models[id],v=p.variants[c]
 show('product','Коллекция',`
 <div class="gallery">
  <button class="inspect" data-expand aria-label="Развернуть фотографию"><img class="focus-image" src="${asset(v.images[photo])}" alt="${title(p)}, ${v.color[0].toLowerCase()}"><span>${icon('zoom')}</span></button>
  ${heart(id)}
  ${v.images.length>1?`<div class="thumbs">${v.images.map((file,i)=>`<button data-photo="${i}" aria-pressed="${i===photo}" aria-label="Фото ${i+1}"><img src="${asset(file)}" alt=""></button>`).join('')}</div>`:''}
 </div>
 <div class="product-line"><h3>${title(p)}</h3><b>${price(p.price)}</b></div>
 <div class="color-line">${swatches(p,c,'product')} ${v.color[0]}
  <a href="#studio" class="view-360" data-studio="${p.id}" data-option="${c}">${icon('spin')}<span>Вид 360°</span></a>
 </div>
 <p class="product-desc">${p.description}</p>
 <div class="size-line"><strong>Рост, см</strong><button class="under" data-panel="sizes">Таблица размеров</button></div>
 <div class="sizes" role="group" aria-label="Выберите рост">${sizes.map(n=>`<button data-height="${n}" aria-pressed="${n===h}">${n}</button>`).join('')}</div>
 <div class="action"><button class="pill" data-add>${h?'Добавить в корзину':'Выберите рост'} ${icon('bag')}</button></div>`,!!prior)
 const gallery=$('.gallery')
 let sx=0
 gallery.addEventListener('touchstart',ev=>{sx=ev.changedTouches[0].clientX},{passive:true})
 gallery.addEventListener('touchend',ev=>{
   const dx=ev.changedTouches[0].clientX-sx
   if(Math.abs(dx)>50 && v.images.length>1)changePhoto((chosen.photo+(dx<0?1:-1)+v.images.length)%v.images.length)
 },{passive:true})
}
function refreshLightbox(){
 const {id,c,photo}=chosen
 const files=models[id].variants[c].images
 let img=$('img',lightbox)
 if(!img){
   img=document.createElement('img');img.draggable=false
   lightbox.prepend(img)
 }
 img.src=asset(files[photo])
 img.alt=title(models[id])+', фото '+(photo+1)
 $('.photo-controls',lightbox).hidden=files.length===1
 $('.photo-controls span',lightbox).textContent=(photo+1)+' / '+files.length
 if(!pref.matches)img.animate([{opacity:.55,scale:.98},{opacity:1,scale:1}],{duration:380,easing:'ease-out'})
}
function stepPhoto(dir){
 const n=models[chosen.id].variants[chosen.c].images.length
 changePhoto((chosen.photo+dir+n)%n)
 refreshLightbox()
}
lightbox.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  e.preventDefault()
  stepPhoto(e.key==='ArrowRight'?1:-1)
 }
})
lightbox.addEventListener('click',e=>{if(e.target===lightbox)lightbox.close()})
let finger=0
lightbox.addEventListener('touchstart',e=>{finger=e.touches.length===1?e.touches[0].clientX:null},{passive:true})
lightbox.addEventListener('touchend',e=>{
 if(finger===null||e.touches.length)return
 const dx=e.changedTouches[0].clientX-finger
 if(Math.abs(dx)>55)stepPhoto(dx<0?1:-1)
},{passive:true})
function changePhoto(index){
 chosen.photo=index
 const img=$('.focus-image')
 img.src=asset(models[chosen.id].variants[chosen.c].images[index])
 img.alt=title(models[chosen.id])+', фото '+(index+1)
 $$('[data-photo]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.photo)===index))
 if(!pref.matches)img.animate([{opacity:.4,transform:'scale(1.05)'},{opacity:1,transform:'none'}],{duration:440,easing:'ease-out'})
}
function sizeGuide(){
 const via=panel==='product'
 show('sizes','Таблица размеров',`<p>Рост указан в сантиметрах. Измерьте ребёнка без обуви от макушки до пола. Для свободной посадки можно взять следующий размер.</p>
  <table><thead><tr><th>Рост</th><th>Размер</th></tr></thead><tbody>
  ${sizes.map(n=>`<tr><td>${n-5}–${n} см</td><td>${n}</td></tr>`).join('')}</tbody></table>
  <p class="fine">Пример ростовки для первого выпуска. Перед покупкой уточните мерки готовой вещи.</p>
  ${via?`<button class="pill" data-back>К выбору размера ${icon('right')}</button>`:''}`,via)
}
function add(){
 const {id,c,h}=chosen
 if(!h){
   $('.sizes').scrollIntoView({block:'nearest'})
   $('.sizes button').focus({preventScroll:true})
   if(!pref.matches)$('.sizes').animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:240,iterations:2})
   return
 }
 const x=bag.find(v=>v.id===id&&v.c===c&&v.h===h)
 if(!x)bag.push({id,c,h,q:1})
 else if(x.q<99)x.q++
 cart(true)
}
function cart(added=false,keep=false){
 const scroll=body.scrollTop
 show('bag','Корзина',bag.length?`${added?'<p class="success">'+icon('check')+'Вещь добавлена в корзину</p>':''}
 <div class="basket">${bag.map(({id,c,h,q},i)=>{
   const p=models[id],v=p.variants[c]
   return `<div class="cart-row">
    <button class="cart-pic" data-buy="${id}" data-variant="${c}" data-fit="${h}"><img alt="${title(p)}" src="${asset(v.images[0])}"></button>
    <div><h3>${title(p)}</h3><small>${v.color[0]} · ${h} см</small>
    <div class="quantity"><button aria-label="Уменьшить количество" data-step="-1" data-n="${i}" ${q===1?'disabled':''}>${icon('minus')}</button>${q}<button aria-label="Увеличить количество" data-step="1" data-n="${i}" ${q===99?'disabled':''}>${icon('plus')}</button></div></div>
    <div class="end"><b>${price(q*p.price)}</b><button class="under" data-step="0" data-n="${i}">Убрать</button></div>
   </div>`
 }).join('')}</div>
 <div class="total">Итого <b>${price(money())}</b></div>
 <button class="pill" data-panel="checkout">К оформлению ${icon('next')}</button>
 <a href="#collection" class="under continue">Продолжить покупки</a>`:blank('Корзина пустая','Выберите любимую героиню и добавьте вещь в корзину.'))
 if(keep)body.scrollTop=scroll
}
function summary(){
 return bag.map(({id,c,h,q})=>title(models[id])+' · '+models[id].variants[c].color[0]+' · '+h+' см × '+q+' — '+price(models[id].price*q))
}
function checkout(){
 show('checkout','Ваш заказ',`<p class="demo">Магазин работает в демонстрационном режиме. Сохраните подборку на устройстве. Заказ не отправляется, оплата не списывается.</p>
 <div class="summary">${summary().map(s=>'<p>'+s+'</p>').join('')}</div>
 <div class="total">Итого <b>${price(money())}</b></div>
 <button class="pill" data-export>Сохранить список ${icon('next')}</button>
 <button class="under continue" data-back>Вернуться в корзину</button>`,true)
}
function download(){
 const data=['E.D.N. — Мода как игра','Список покупок','',...summary(),'','Итого '+price(money()),'','Демонстрационная подборка. Заказ не отправлен.'].join('\r\n')
 const file=URL.createObjectURL(new Blob(['\ufeff',data],{type:'text/plain;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=file;a.download='E.D.N. — список покупок.txt';a.click()
 setTimeout(()=>URL.revokeObjectURL(file),2500)
 $('[data-export]').innerHTML='Скачать ещё раз '+icon('check')
}
const pages={search,favorites,bag:cart,menu,sizes:sizeGuide,checkout}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]')
 if(a&&drawer.open){
  e.preventDefault()
  const dest=$(a.hash)
  if(a.hasAttribute('data-studio')){
    const i=window.EDN_LOOKS.findIndex(p=>p.id===+a.dataset.studio&&p.variant===+a.dataset.option)
    document.querySelector('[data-color="'+i+'"]')?.click()
  }
  close()
  setTimeout(()=>{if(dest){dest.scrollIntoView();history.replaceState(null,'',a.hash)}},pref.matches?0:280)
  return
 }
 const b=e.target.closest('button')
 if(!b||b.disabled||closing)return
 const d=b.dataset, has=key=>Object.hasOwn(d,key)
 if(has('expand')){
   refreshLightbox()
   lightbox.showModal()
 }else if(has('photoClose'))lightbox.close()
 else if(has('photoStep'))stepPhoto(+d.photoStep)
 else if(has('panel')){
   if(d.panel==='search')query=''
   pages[d.panel]()
 }else if(has('close'))close()
 else if(has('back')){
  if(panel==='sizes')product(chosen.id,chosen.c,chosen.h,chosen.photo)
  else if(panel==='checkout')cart()
  else if(prior&&pages[prior])pages[prior]()
  else close()
 }else if(has('buy')) product(+d.buy,+d.variant||0,+d.fit||null)
 else if(has('photo')) changePhoto(+d.photo)
 else if(has('save')){
   const id=+d.save,remove=saved.includes(id)
   saved=remove?saved.filter(i=>i!==id):[...saved,id]
   sync()
   if(panel==='favorites')favorites()
   if(!drawer.open)notify(remove?'Убрано из избранного':'В избранном · '+title(models[id]))
 }else if(has('swatch')){
   const id=+d.id,c=+d.swatch
   currentColors[id]=c
   if(d.where==='product'){
    const y=body.scrollTop
    product(id,c,chosen.h)
    body.scrollTop=y
   }
   const el=$('#item-'+id)
   const template=document.createElement('template')
   template.innerHTML=card(models[id]);el.replaceChildren(...template.content.firstElementChild.childNodes)
   if(d.where==='card')el.querySelector('[aria-pressed=true].swatch')?.focus({preventScroll:true})
   sync()
 }else if(has('height')){
   chosen.h=+d.height
   $$('[data-height]').forEach(el=>el.setAttribute('aria-pressed',el===b))
   $('[data-add]').innerHTML='Добавить в корзину '+icon('bag')
 }else if(has('add'))add()
 else if(has('step')){
    const i=+d.n
    if(+d.step===0)bag.splice(i,1)
    else bag[i].q+=+d.step
    cart(false,true)
 }else if(has('export'))download()
 else if(has('filter')){
   $$('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',el===b))
   let number=0
   $$('.card',rack).forEach(el=>{
     el.hidden=d.filter!=='all'&&d.filter!==el.dataset.cat
     if(!el.hidden){
       number++
       el.classList.add('in')
       if(!pref.matches)el.animate([{opacity:.23,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:500,delay:(number-1)*60,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'})
     }
   })
   rack.scrollLeft=0
   $('#collection sup').textContent='(0'+number+')'
   $('.rack-progress').hidden=number<2
   rack.parentElement.style.setProperty('--parts',number)
 }
})
rack.addEventListener('scroll',()=>rack.parentElement.style.setProperty('--progress',rack.scrollLeft/Math.max(1,rack.scrollWidth-rack.clientWidth)),{passive:true})
sync()
})()

