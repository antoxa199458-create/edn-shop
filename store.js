/* Данные выпуска. Цены, палитры и ростовка редактируются здесь. */
(()=>{
'use strict'
const prices = new Intl.NumberFormat('ru-RU')
const sizes=[104,110,116,122,128,134,140]
const pink=['Розовый','#ff5b9b','pink'], black=['Чёрный','#211f22','black'], vanilla=['Ванильный','#ffe4ae','vanilla']
const rose=['Розовое','#fc5691','luna'],ink=['Чёрное','#211f22','luna-black']
// Первый кадр показываем на палитре, последний — предметная съёмка для примерочной.
const models=[
  {id:0,name:'Рокси',kind:'Свитшот',category:'sweat',price:5490,
   description:'У Рокси длинные синие волосы из пряжи, мягкое красное сердце и крошечные очки. Свободный свитшот с круглым воротом и мягкими манжетами.',
   variants:[{color:pink,images:['story-roxy-pink','cover','detail-blue','item-0']},
             {color:black,images:['story-roxy-black','shoot-3988','hop','cover-3','rock','item-0-black']},
             {color:vanilla,images:['story-roxy-vanilla','shoot-4041','shoot-4042','item-0-vanilla']}]},
  {id:1,name:'Луна',kind:'Платье',category:'dress',price:6290,
   description:'В косах у Луны золотые звёзды, на сиреневой пачке мерцают блёстки. На платье с коротким рукавом — оборка из фатина. Сменный комплект входит в набор.',
   variants:[{color:rose,images:['story-luna-pink','portrait-luna','shoot-4011','detail-luna','cover-2','item-1']},
             {color:ink,images:['story-luna-black','item-1-black']}]},
  {id:2,name:'Василиса',kind:'Свитшот',category:'sweat',price:5490,
   description:'Героиня из сказки в алом кокошнике и сапожках. Длинные светлые пряди так и хочется заплести в косу. Свитшот свободного кроя с эластичным поясом.',
   variants:[{color:vanilla,images:['story-vasilisa-vanilla','shoot-4024','portrait-vanilla','shoot-4038','item-2']},
             {color:pink,images:['story-vasilisa-pink','portrait-berry','shoot-4002','shoot-3998','item-2-berry']},
             {color:black,images:['story-vasilisa-black','story-vasilisa-studio','item-2-black']}]},
  {id:3,name:'Снежа',kind:'Платье',category:'dress',price:6290,initial:1,
   description:'У Снежи светлые волосы, ажурная корона и голубой наряд с атласной юбкой. На лифе сверкает камень в форме капли. Платье с коротким рукавом и оборкой из фатина.',
   variants:[{color:rose,images:['story-snow-pink','shoot-4004','shoot-4009','detail-luna','item-3']},
             {color:ink,images:['story-snow-black','item-3-black']}]}
]
const $=(s,el=document)=>el.querySelector(s)
const $$=(s,el=document)=>Array.from(el.querySelectorAll(s))
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`
const price=n=>prices.format(n)+' ₽'
const title=p=>p.kind+' «'+p.name+'»'
const asset=file=>'assets/'+file+'.webp'
// Номера выпущенных вариантов сохраняем для корзин и восьми готовых ракурсов.
const looks=window.EDN_LOOKS=[[0,0],[0,1],[2,0],[2,1],[1,0],[0,2],[2,2],[1,1],[3,0],[3,1]].map(([id,variant],index)=>{
 const p=models[id],v=p.variants[variant]
 return {index,id,kind:p.kind,variant,name:p.name,price:price(p.price),color:v.color[0],hex:v.color[1],
   dress:p.category==='dress',tone:v.color[2],asset:v.images.at(-1),rank:['black','luna-black','pink','vanilla','luna'].indexOf(v.color[2])}
})
const lookFor=(id,c)=>looks.find(x=>x.id===id&&x.variant===c)
const lightbox=$('#lightbox')
const drawer=$('#panel'), body=$('.panel-body'), topBar=$('.panel-top')
const pref=matchMedia('(prefers-reduced-motion: reduce)')
const currentColors=models.map(p=>p.initial??0)
let panel='', prior='', saved=[], bag=[], timer,closing=false
try{
  const data=JSON.parse(localStorage.getItem('edn.issue.01')||'{}')
  for(const p of models){
    const c=data.colors?.[p.id]
    if(Number.isInteger(c)&&p.variants[c])currentColors[p.id]=c
  }
  if(Array.isArray(data.saved))saved=data.saved.filter(id=>Number.isInteger(id)&&models[id])
  if(Array.isArray(data.bag))bag=data.bag.filter(x=>x && Number.isInteger(x.id)&&models[x.id]?.variants[x.c]&&sizes.includes(x.h)&&Number.isInteger(x.q)&&x.q>0&&x.q<=99)
}catch{}
const money=()=>bag.reduce((s,x)=>s+models[x.id].price*x.q,0)
const count=()=>bag.reduce((s,x)=>s+x.q,0)
function sync(){
  try{localStorage.setItem('edn.issue.01',JSON.stringify({saved,bag,colors:currentColors}))}catch{}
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
function swatches(p,c,where){
 const choices=looks.filter(v=>v.id===p.id).sort((a,b)=>a.rank-b.rank)
 const dots=choices.map(v=>`<button aria-label="${v.color}" aria-pressed="${c===v.variant}" data-swatch="${v.variant}" data-where="${where}" data-id="${p.id}" style="--swatch:${v.hex}" class="swatch"></button>`)
 return `<div class="swatches" role="group" aria-label="Цвет. ${title(p)}">${dots.join('')}</div>`
}
function card(p){
 const c=currentColors[p.id],v=p.variants[c]
 return `<article class="card rise" data-cat="${p.category}" id="item-${p.id}">
  <div class="product-photo">
    <button class="card-open" aria-label="Смотреть ${title(p)}, ${v.color[0].toLowerCase()}" data-buy="${p.id}" data-variant="${c}">
      <img class="flat" src="${asset(v.images.at(-1))}" alt="${title(p)}, ${v.color[0].toLowerCase()}" loading="lazy">
      <span class="stories" aria-hidden="true">${p.variants.map((opt,i)=>
        `<img class="worn" data-look-option="${i}" src="${asset(opt.images[0])}" alt="" loading="lazy" decoding="async">`
      ).join('')}</span>
      <span class="quick">${icon('plus')}</span>
    </button>
    ${heart(p.id)}
  </div>
  <div class="card-label">
    <h3><button data-buy="${p.id}" data-variant="${c}">${title(p)}</button></h3>
    <p>${price(p.price)}</p><div class="card-colors">${swatches(p,c,'card')}<span>${v.color[0]}</span></div>
  </div></article>`
}
const rack=$('#rack')
rack.innerHTML=models.map(card).join('')
rack.parentElement.style.setProperty('--parts',models.length)
// Пока цвет только примеряют, не меняем сохранённый выбор и 3D-модель.
function showCard(id,preview=null){
 const el=$('#item-'+id), c=preview??currentColors[id], p=models[id], color=p.variants[c].color[0]
 const open=$('.card-open',el)
 if(preview===null){
   delete el.dataset.preview
   el.classList.remove('previewing')
 }else{
   el.dataset.preview=c
   const img=$('.worn[data-look-option="'+c+'"]',el)
   if(img.complete&&img.naturalWidth){
     for(const frame of $$('.worn',el))frame.classList.toggle('is-visible',frame===img)
     el.classList.add('previewing')
   }
 }
 for(const b of $$('[data-buy]',el))b.dataset.variant=c
 open.setAttribute('aria-label','Смотреть '+title(p)+', '+color.toLowerCase())
 $('.card-colors span',el).textContent=color
 for(const b of $$('.swatch',el))b.classList.toggle('is-preview',+b.dataset.swatch===preview)
}
for(const {id} of models){
 const el=$('#item-'+id)
 for(const img of $$('.worn',el)){
   img.addEventListener('load',()=>{
     if(el.dataset.preview===img.dataset.lookOption)showCard(id,+img.dataset.lookOption)
   },{once:true})
 }
 $('.card-open',el).addEventListener('pointerenter',e=>{
   if(e.pointerType==='mouse'&&el.dataset.preview===undefined)showCard(id,currentColors[id])
 })
 for(const b of $$('.swatch',el)){
   b.addEventListener('pointerenter',e=>{
     if(e.pointerType==='mouse')showCard(id,+b.dataset.swatch)
   })
   b.addEventListener('focus',()=>{
     if(b.matches(':focus-visible'))showCard(id,+b.dataset.swatch)
   })
 }
 el.addEventListener('pointerleave',e=>{
   if(e.pointerType==='mouse')showCard(id)
 })
 el.addEventListener('focusout',e=>{
   if(!el.contains(e.relatedTarget)&&!el.matches(':hover'))showCard(id)
 })
}
function selectColor(id,c,origin){
 if(!lookFor(id,c))return
 if(currentColors[id]!==c){
   currentColors[id]=c
   const el=$('#item-'+id),v=models[id].variants[c]
   // Не заменяем карточку целиком при смене ткани. Сохраняем фокус и положение ленты.
   $$('.swatch',el).forEach(b=>b.setAttribute('aria-pressed',+b.dataset.swatch===c))
   $('.flat',el).src=asset(v.images.at(-1))
   $('.flat',el).alt=title(models[id])+', '+v.color[0].toLowerCase()
   if(origin!=='card')showCard(id)
   sync()
 }
 if(origin==='card')showCard(id,c)
 if(origin!=='studio')window.EDNStudio?.choose(lookFor(id,c).index,false)
}
window.EDNColors={get:id=>currentColors[id],select:selectColor}
let lastActive=null,backY=0
function show(name,title,content,back=false){
 if(closing)return
 window.EDNParcel?.stop()
 if(!drawer.open){
    lastActive=document.activeElement
    backY=scrollY
    const px=window.innerWidth-document.documentElement.clientWidth
    document.body.style.paddingRight=px+'px'
    document.documentElement.classList.add('locked')
    drawer.showModal()
 }
 panel=name
 drawer.dataset.page=name
 const listBack=name==='product'&&prior==='order'
 const backButton=listBack?`<button class="all-pieces prev" data-back>${icon('right')}Все вещи</button>`:
   back?'<button class="tool prev" data-back aria-label="Назад">'+icon('right')+'</button>':''
 const target=name==='bag'?`<span class="bag-target">${icon('bag')}</span>`:''
 topBar.innerHTML=`${backButton}${target}<h2 id="panel-title">${title}</h2><button class="tool" data-close aria-label="Закрыть">${icon('close')}</button>`
 body.innerHTML=content
 if(listBack)$('#panel-title').textContent=$('.product-line h3',body).textContent
 body.scrollTop=0
 sync()
 const focus=$('[autofocus]',body)||$('[data-close]',topBar)
 focus.focus({preventScroll:true})
 if(!pref.matches)body.animate([{opacity:.15,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
}
function close(){
 if(!drawer.open||closing)return
 window.EDNParcel?.stop()
 closing=true
 const finish=()=>{
  drawer.close()
  drawer.classList.remove('closing')
  document.documentElement.classList.remove('locked')
  document.body.style.paddingRight=''
  if(scrollY!==backY)window.scrollTo({top:backY,behavior:'instant'})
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
   const matches=v=>{
    const text=normalize(title(p)+' '+v.color[0]+' '+(p.category==='sweat'?'свитшоты':'платья')+' '+p.description)
    return words.every(w=>text.includes(w))
   }
   const c=matches(p.variants[currentColors[p.id]])?currentColors[p.id]:p.variants.findIndex(matches)
   if(c>=0)rows.push(line(p,c))
  }
  $('.results').innerHTML=rows.length?`<h3>${words.length?'Результаты':'Вся коллекция'}</h3>`+rows.join(''):blank('Ничего не нашли','Попробуйте «Рокси», «Луна», «Василиса» или «Снежа».')
  sync()
 }
 input.value=query;input.addEventListener('input',run);run()
}
function favorites(){
 show('favorites','Избранное',saved.length?saved.map(id=>line(models[id],currentColors[id])).join(''):blank('Здесь пока пусто','Нажмите на сердечко у вещи, чтобы отложить её.'))
}
function menu(){
 show('menu','Меню',`<nav>${[['collection','Коллекция'],['studio','Примерочная 360°'],['lookbook','Лукбук'],['about','О бренде'],['help','Покупателям']].map(([id,t])=>`<a href="#${id}">${t} ${icon('up')}</a>`).join('')}</nav><p class="menu-note">E.D.N. &nbsp;·&nbsp; Выпуск № 01</p>`)
 body.insertAdjacentHTML('afterbegin',`<button class="menu-search" data-panel="search">${icon('search')}Поиск по коллекции</button>`)
}
function chooseItem(){
 show('order','Выберите вещь',models.map(p=>line(p,currentColors[p.id])).join(''))
}
// Выбор по тому, что в кадре при нажатии, в том числе после свайпа без смены URL.
function order(){
 const middle=innerHeight/2
 const chapter=$$('main > section').find(s=>s.getBoundingClientRect().bottom>middle)?.id
 let item
 if(chapter==='cover'){
   const shot=$('.cover-shot.active')
   return product(+shot.dataset.coverItem,+shot.dataset.variant,null,0,'order')
 }
 if(chapter==='studio')item=$('#try-on')
 if(chapter==='lookbook')item=$('#look-text [data-buy]')
 if(chapter==='about'){
   const snow=$('[data-pin="2"][aria-pressed="true"]')
   return product(snow?3:1,0,null,0,'order')
 }
 if(chapter==='collection'){
   const cards=$$('.card:not([hidden])',rack)
   const current=cards.length===1 ? cards[0] : rack.scrollWidth>rack.clientWidth && cards.find(el=>{
     const r=el.getBoundingClientRect()
     return r.left<=innerWidth/2&&r.right>=innerWidth/2
   })
   if(current)item=$('.card-open',current)
 }
 if(!item)return chooseItem()
 product(+item.dataset.buy,+item.dataset.variant||0,null,0,'order')
}
let chosen={id:0,c:0,h:null,photo:0}
function thumbs(files,photo){
 return files.map((file,i)=>`<button data-photo="${i}" aria-pressed="${i===photo}" aria-label="Фото ${i+1}"><img src="${asset(file)}" alt=""></button>`).join('')
}
// Отдельный просмотр в открытой галерее. Рост, выбранное фото и товар при наведении не меняются.
function showGallery(c,index,preview=false){
 const p=models[chosen.id], v=p.variants[c], row=$('.color-line',body), gallery=$('.gallery',body)
 row.toggleAttribute('data-preview',preview)
 for(const b of $$('.swatch',row))b.classList.toggle('is-preview',preview&&+b.dataset.swatch===c)
 $('.selected-color',row).textContent=v.color[0]
 for(const button of $$('[data-heroine]',body)){
   const next=asset(lookFor(+button.dataset.heroine,c).asset)
   const face=$('img',button)
   if(face.getAttribute('src')!==next)face.src=next
 }
 if(+gallery.dataset.color!==c){
   gallery.dataset.color=c
   $('.thumbs',gallery).innerHTML=thumbs(v.images,index)
 }
 const img=$('.focus-image',gallery), file=v.images[index]
 if(img.dataset.file===file)return
 img.dataset.file=file
 img.src=asset(file)
 img.alt=title(p)+', '+v.color[0].toLowerCase()+', фото '+(index+1)
 img.classList.toggle('is-flat',index===v.images.length-1)
 $$('[data-photo]',gallery).forEach(b=>b.setAttribute('aria-pressed',+b.dataset.photo===index))
 if(!pref.matches)img.animate([{opacity:.55,transform:'scale(1.02)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
}
function productColor(id,c){
 if(id!==chosen.id)return
 if(c===chosen.c){changePhoto(0);return}
 const p=models[id],v=p.variants[c]
 const flat=chosen.photo===p.variants[chosen.c].images.length-1
 selectColor(id,c,'product')
 chosen.c=c
 const index=flat?v.images.length-1:0
 const row=$('.color-line',body)
 $$('.swatch',row).forEach(b=>b.setAttribute('aria-pressed',+b.dataset.swatch===c))
 $('.view-360',row).dataset.option=c
 changePhoto(index)
 if(!pref.matches)window.EDNParcel?.prepare(lookFor(id,c))
}
function heroinePicker(p,c){
 if(p.category!=='dress')return ''
 return `<div class="heroines" role="group" aria-label="Героиня платья"><span>Героиня</span>
  ${models.filter(m=>m.category==='dress').map(m=>`<button data-heroine="${m.id}" aria-pressed="${m.id===p.id}">
    <span><img src="${asset(lookFor(m.id,c).asset)}" alt=""></span>${m.name}</button>`).join('')}
 </div>`
}
function product(id,c=0,h=null,photo=0,from=panel){
 if(!['product','sizes'].includes(from))prior=from
 selectColor(id,c,'product')
 chosen={id,c,h,photo}
 const p=models[id],v=p.variants[c]
 show('product','Коллекция',`
 <div class="gallery" data-color="${c}">
  <button class="inspect" data-expand aria-label="Развернуть фотографию"><img class="focus-image${photo===v.images.length-1?' is-flat':''}" data-file="${v.images[photo]}" src="${asset(v.images[photo])}" alt="${title(p)}, ${v.color[0].toLowerCase()}"><span>${icon('zoom')}</span></button>
  ${heart(id)}
  <div class="thumbs">${thumbs(v.images,photo)}</div>
 </div>
 <div class="product-line"><h3>${title(p)}</h3><b>${price(p.price)}</b></div>
 ${heroinePicker(p,c)}
 <div class="color-line">${swatches(p,c,'product')} <span class="selected-color">${v.color[0]}</span>
  <a href="#studio" class="view-360" data-studio="${p.id}" data-option="${c}">${icon('spin')}<span>Вид 360°</span></a>
 </div>
 <p class="product-desc">${p.description}</p>
 <div class="size-line"><strong>Рост, см</strong><button class="under" data-panel="sizes">Таблица размеров</button></div>
 <div class="sizes" role="group" aria-label="Выберите рост">${sizes.map(n=>`<button data-height="${n}" aria-pressed="${n===h}">${n}</button>`).join('')}</div>
 <div class="action"><button class="pill" data-add>${h?'Добавить в корзину':'Выберите рост'} ${icon('bag')}</button></div>`,!!prior)
 const gallery=$('.gallery')
 const colors=$('.color-line .swatches',body)
 for(const b of $$('.swatch',colors)){
   b.addEventListener('pointerenter',e=>{
     if(e.pointerType==='mouse')showGallery(+b.dataset.swatch,0,true)
   })
 }
 colors.addEventListener('pointerleave',e=>{
   if(e.pointerType==='mouse')showGallery(chosen.c,chosen.photo)
 })
 if(!pref.matches)window.EDNParcel?.prepare(lookFor(id,c))
 photoSwipe(gallery,dir=>{
   const n=p.variants[chosen.c].images.length
   changePhoto((chosen.photo+dir+n)%n)
 })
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
function photoSwipe(element,onStep){
 let finger=null
 element.addEventListener('touchstart',e=>{finger=e.touches.length===1?e.touches[0]:null},{passive:true})
 element.addEventListener('touchend',e=>{
   if(!finger||e.touches.length)return
   const end=e.changedTouches[0],dx=end.clientX-finger.clientX,dy=end.clientY-finger.clientY
   finger=null
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25)onStep(dx<0?1:-1)
 },{passive:true})
}
photoSwipe(lightbox,stepPhoto)
function changePhoto(index){
 chosen.photo=index
 showGallery(chosen.c,index)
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
 if(x?.q===99){cart();return}
 if(!x)bag.push({id,c,h,q:1})
 else x.q++
 cart(true)
 if(!pref.matches)window.EDNParcel?.play(lookFor(id,c),h)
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
 <button class="gift-preview" data-parcel>
   <img alt="" src="${asset('carton')}">
   <span>Фирменная коробка E.D.N.<small>Рассмотреть упаковку</small></span>${icon('spin')}
 </button>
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
const pages={search,favorites,bag:cart,menu,sizes:sizeGuide,checkout,order:chooseItem}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]')
 // При движении к предыдущему разделу шапка уже видна к концу прокрутки.
 if(a&&a.hash&&a.hash!=='#cover'){
   const section=$(a.hash)
   if(section?.matches('main > section')){
     section.style.scrollMarginTop=section.getBoundingClientRect().top<0?'var(--header)':''
   }
 }
 if(a&&drawer.open){
  e.preventDefault()
  const dest=$(a.hash)
  if(a.hasAttribute('data-studio')){
    window.EDNStudio?.choose(lookFor(+a.dataset.studio,+a.dataset.option).index)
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
 else if(has('order'))order()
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
 else if(has('heroine')&&+d.heroine!==chosen.id){
   const flat=chosen.photo===models[chosen.id].variants[chosen.c].images.length-1
   const id=+d.heroine,scroll=body.scrollTop
   product(id,chosen.c,chosen.h,flat?models[id].variants[chosen.c].images.length-1:0)
   body.scrollTop=scroll
   $('button[data-heroine="'+id+'"]',body).focus({preventScroll:true})
 }
 else if(has('photo')) changePhoto(+d.photo)
 else if(has('save')){
   const id=+d.save,remove=saved.includes(id)
   const card=b.closest('.card')
   if(!remove&&card?.dataset.preview!==undefined)selectColor(id,+card.dataset.preview,'card')
   saved=remove?saved.filter(i=>i!==id):[...saved,id]
   sync()
   if(panel==='favorites')favorites()
   if(!drawer.open)notify(remove?'Убрано из избранного':'В избранном · '+title(models[id]))
 }else if(has('swatch')){
   const id=+d.id,c=+d.swatch
   if(d.where==='product')productColor(id,c)
   else{
     const compare=e.pointerType==='touch'&&b.closest('.card').dataset.preview===d.swatch&&currentColors[id]===c
     selectColor(id,c,'card')
     if(compare)showCard(id)
   }
 }else if(has('height')){
   chosen.h=+d.height
   $$('[data-height]').forEach(el=>el.setAttribute('aria-pressed',el===b))
   $('[data-add]').innerHTML='Добавить в корзину '+icon('bag')
 }else if(has('add'))add()
 else if(has('parcel')&&bag.length){
    const item=bag.find(v=>v.id===chosen.id&&v.c===chosen.c&&v.h===chosen.h)||bag.at(-1)
    window.EDNParcel?.play(lookFor(item.id,item.c),item.h,true)
 }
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
   rack.dataset.filter=d.filter
   $('#collection sup').textContent='(0'+number+')'
   $('.rack-progress').hidden=number<2
   rack.parentElement.style.setProperty('--parts',number)
 }
})
rack.addEventListener('scroll',()=>rack.parentElement.style.setProperty('--progress',rack.scrollLeft/Math.max(1,rack.scrollWidth-rack.clientWidth)),{passive:true})
sync()
})()

