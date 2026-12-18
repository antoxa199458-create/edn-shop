/* Литые формы обложки. Контуры замкнуты, толщина плавно убывает к кромке. */
(()=>{
'use strict'
const T=window.THREE, tau=2*Math.PI
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const cover=document.getElementById('cover')
let on=true, pointerX=0,pointerY=0
function contour(heart){
  const c=new T.Shape()
  if(heart){
    c.moveTo(0,.565)
    c.bezierCurveTo(.26,1.05,.96,.96,1,.373)
    c.bezierCurveTo(1.05,-.135,.51,-.588,.13,-.877)
    c.bezierCurveTo(.04,-.942,-.04,-.942,-.13,-.877)
    c.bezierCurveTo(-.51,-.588,-1.05,-.135,-1,.373)
    c.bezierCurveTo(-.96,.96,-.26,1.05,0,.565)
  }else{
    const turn=(x,y,i)=>{
      const a=tau*i/5
      return [x*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-x*Math.sin(a)]
    }
    c.moveTo(0,1)
    for(let i=0;i<5;i++){
      c.bezierCurveTo(...turn(.196,1,i),...turn(.214,.596,i),...turn(0,.614,i+.5))
      c.bezierCurveTo(...turn(-.214,.596,i+1),...turn(-.196,1,i+1),...turn(0,1,i+1))
    }
    c.closePath()
  }
  return c
}
function inflate(heart){
  const cols=180, rows=88
  const p=contour(heart).getSpacedPoints(cols)
  const pos=[],ix=[]
  for(let j=0;j<=rows;j++){
    const u=j*Math.PI/rows,r=Math.sin(u),z=Math.cos(u)
    for(let i=0;i<cols;i++){
      const v=p[i], a=tau*i/cols
      const k=heart? r**1.65:r**1.55
      const x=r*((1-k)*Math.sin(a)*.74+k*v.x)
      const y=r*((1-k)*Math.cos(a)*.74+k*v.y)
      const fold=.0014*Math.sin(16*a+u*5)+.0018*Math.cos(23*a+3*u+.3)
      const h=(heart?.58:.413)*(1+.018*Math.cos(4*a+2)*r*r)
      pos.push(x,y,z*h + fold*r**3)
      if(j<rows){
        const A=j*cols+i,B=j*cols+(i+1)%cols,C=A+cols,D=B+cols
        ix.push(A,B,C,B,D,C)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  const n=geo.attributes.normal
  for(let i=0;i<cols;i++){n.setXYZ(i,0,0,1);n.setXYZ(rows*cols+i,0,0,-1)}
  return geo
}
// Замкнутые поперечные сечения. Для полюсов и складок сохраняем
// общие вершины по окружности, чтобы блик проходил через стык.
function rings(cols,rows,sample){
  const positions=[],indices=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
    positions.push(...sample(tau*i/cols,j/rows,i))
    if(j===rows)continue
    const a=cols*j+i,b=cols*j+(i+1)%cols
    indices.push(a,b,a+cols,b,b+cols,a+cols)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
const finish={silver:0,pink:1,candy:2,foil:3,swirl:4,stick:5,berry:6,leaf:7,stem:8}
const materials=new Map()
function part(group,geometry,surface,x=0,y=0,z=0){
  if(!materials.has(surface)){
    const material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,
      uniforms:{finish:{value:surface}},side:surface===finish.foil?T.DoubleSide:T.FrontSide})
    materials.set(surface,material)
  }
  const mesh=new T.Mesh(geometry,materials.get(surface))
  mesh.position.set(x,y,z)
  group.add(mesh)
  return mesh
}
function candy(){
  const group=new T.Group()
  const body=rings(96,60,(a,t)=>{
    const u=2*t-1
    const r=.49*Math.pow(1-Math.pow(Math.abs(u),2.6),.5)
    const crease=1+Math.pow(u,6)*.08*Math.sin(10*a+u*5)
    return [.662*u,r*Math.cos(a)*crease,r*Math.sin(a)*crease]
  })
  part(group,body,finish.candy)
  for(const sign of [-1,1]){
    // Собранная у узла плёнка раскрывается веером, край вырезан зубцами.
    const tail=rings(128,26,(a,t,i)=>{
      const fold=1+.192*Math.cos(8*a)+.048*Math.sin(16*a+.3)
      const v=a+.86*sign*(1-t)**2
      const r=(.118+.305*t**1.14)*fold
      const edge=(.047*(i%2)+.018*Math.cos(8*a))*t**5
      return [.593+.507*t+edge,r*Math.cos(v),r*Math.sin(v)*(.9-.54*t)]
    })
    part(group,tail,finish.foil).rotation.y=sign<0?Math.PI:0
    const tie=new T.TorusGeometry(.137,.031,14,54)
    part(group,tie,finish.silver,.65*sign).rotation.y=Math.PI/2
  }
  return group
}
const winding=3.12
function lollipop(){
  const group=new T.Group()
  // Единая спираль на обеих сторонах. Впадины между витками и
  // закругление по краю меняют нормаль вместе с рисунком карамели.
  const disk=rings(136,170,(a,t)=>{
    const u=Math.abs(2*t-1),edge=Math.min(1,u*4)
    const r=.562*(1-Math.max(0,(u-.25)/.75))+.144*Math.cos(Math.PI*.5*edge)
    const phase=tau*winding*r/.706-a
    const groove=.034*((1+Math.cos(phase))*.5)**4*Math.min(1,12*r)
    const z=(.15+.033*(1-(r/.706)**2)-groove)*Math.sin(Math.PI*.5*edge)
    return [r*Math.cos(a),-r*Math.sin(a),z*Math.sign(1-2*t)]
  })
  part(group,disk,finish.swirl,0,.395)
  part(group,new T.CylinderGeometry(.062,.062,.91,36),finish.stick,0,-.655)
  const end=part(group,new T.SphereGeometry(.062,32,14),finish.stick,0,-1.11)
  end.scale.y=.5
  return group
}
function cherries(){
  const group=new T.Group()
  const fruit=rings(88,52,(a,t)=>{
    const b=(t-.5)*Math.PI,h=Math.sin(b)
    const r=Math.cos(b)*(1+.09*h+.032*Math.cos(2*a))
    return [r*Math.sin(a),.97*h-.24*Math.max(0,h)**16+.05*Math.max(0,-h)**10,r*Math.cos(a)]
  })
  for(const [x,y,z,size,tilt] of [[-.432,-.472,.126,.514,-.16],[.45,-.289,-.09,.47,.21]]){
    const berry=part(group,fruit,finish.berry,x,y,z)
    berry.rotation.z=tilt
    berry.scale.setScalar(size)
    const stem=new T.CubicBezierCurve3(
      new T.Vector3(x-.68*size*Math.sin(tilt),y+.63*size,z),
      new T.Vector3(x*.74,.47,z),
      new T.Vector3(.025,.43,.09),
      new T.Vector3(.105,.85,.042))
    part(group,new T.TubeGeometry(stem,28,.039,12),finish.stem)
  }
  part(group,new T.SphereGeometry(.059,16,12),finish.stem,.105,.85,.042)
  const leaf=rings(44,40,(a,t)=>{
    const w=Math.sin(Math.PI*t)**.86
    return [.12-.96*t,.807-.22*t+.09*w+.235*Math.cos(a)*w,
      .04+.164*w-.116*Math.sin(a)*w+.064*Math.abs(Math.cos(a))*w]
  })
  part(group,leaf,finish.leaf)
  return group
}
function lightning(){
  const group=new T.Group(),shape=new T.Shape()
  const points=[[.41,1.04],[-.584,-.083],[-.012,-.083],[-.401,-1.045],[.591,.155],[.028,.155]]
    .map(([x,y])=>new T.Vector2(x,y))
  for(const [i,p] of points.entries()){
    const round=i%3===0?.092:.153
    const near=step=>p.clone().addScaledVector(points[(i+step+6)%6].clone().sub(p).normalize(),round)
    const a=near(-1),b=near(1)
    if(!i)shape.moveTo(a.x,a.y)
    else shape.lineTo(a.x,a.y)
    shape.quadraticCurveTo(p.x,p.y,b.x,b.y)
  }
  shape.closePath()
  const bolt=new T.ExtrudeGeometry(shape,{depth:.125,bevelEnabled:true,bevelThickness:.112,bevelSize:.082,bevelSegments:12,curveSegments:12})
  bolt.translate(0,0,-.0625)
  // Полированный выпуклый металл с непрерывным отражением на фасках.
  const {position:p,normal:n}=bolt.attributes
  const table=new Map(),normal=[]
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join(',')
    if(!table.has(key))table.set(key,new T.Vector3())
    normal.push(table.get(key).add(new T.Vector3().fromBufferAttribute(n,i)))
  }
  for(let i=0;i<n.count;i++){
    const v=normal[i].normalize(),x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(Math.abs(z)>.17449)v.set(0,0,Math.sign(z))
    n.setXYZ(i,v.x+.71*x-.26*y,v.y+.65*y-.26*x,v.z)
  }
  part(group,bolt,finish.silver)
  return group
}
const vs=`
  varying vec3 vLocal;
  varying vec3 vNorm;
  varying vec3 vEye;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vLocal=position;
    vNorm=normalMatrix*normal;
    vEye=vec3(-p.xy,5.-p.z*.35);
    gl_Position=projectionMatrix*p;
  }
`
const fs=`
  varying vec3 vLocal;
  varying vec3 vNorm;
  varying vec3 vEye;
  uniform int finish;
  float box(vec2 p,vec2 b,float s){
    vec2 d=abs(p)-b;
    return 1.-smoothstep(-s,s,length(max(d,0.))+min(max(d.x,d.y),0.));
  }
  float lamp(vec3 r,vec3 axis,vec2 size,float blur,float spin){
    vec3 n=normalize(axis);
    vec3 t=normalize(cross(n,vec3(.0,1.,.0)));
    vec2 q=vec2(dot(t,r),dot(cross(n,t),r));
    float a=cos(spin),b=sin(spin);
    return box(mat2(a,b,-b,a)*q,size,blur)*smoothstep(0.,.26,dot(r,n));
  }
  void main(){
    vec3 n=normalize(vNorm)*(gl_FrontFacing?1.:-1.),v=normalize(vEye);
    vec3 d=reflect(-v,n);
    float f=pow(1.-max(0.,dot(n,v)),2.3);
    float h=d.y+.15*d.x-.13*d.z+.09*sin(d.x*3.1-d.z);
    float floorLight=smoothstep(-.46,.1,h);
    vec3 chrome=mix(vec3(.99,.88,.92),vec3(.28,.24,.31),floorLight);
    chrome=mix(chrome,vec3(.9,.91,.98),smoothstep(.0,.08,h));
    chrome=mix(chrome,vec3(.52,.51,.57),smoothstep(.14,.66,h));
    chrome+=.25*smoothstep(.57,.98,h);
    chrome-=.25*exp(-pow(abs(h+.055)*14.,2.));
    chrome=mix(chrome,vec3(.15,.125,.17),lamp(d,vec3(.4,.1,-.8),vec2(.34,.88),.12,-.15)*.85);
    chrome=mix(chrome,vec3(.35,.29,.34),lamp(d,vec3(-.8,-.4,-.23),vec2(.46,.51),.15,-.15)*.76);
    chrome+=.10*sin(d.x*8.+.7*d.z)*smoothstep(.0,.52,h);
    float key=lamp(d,vec3(-.64,.72,.44),vec2(.40,.163),.07,-.32);
    float strip=lamp(d,vec3(.96,.24,.0),vec2(.12,.62),.068,.3);
    float rim=lamp(d,vec3(-.69,.2,-.77),vec2(.10,.51),.055,-.14);
    float base=lamp(d,vec3(-.40,-.86,.05),vec2(.51,.083),.07,.15);
    float hair=lamp(d,vec3(.04,.57,-.93),vec2(.42,.10),.063,.15);
    float top=lamp(d,vec3(-.13,.96,.06),vec2(.42,.15),.13,-.6);
    float point=lamp(d,vec3(-.34,.73,.60),vec2(.06,.12),.046,-.2);
    float bulb=lamp(d,vec3(.61,-.44,-.7),vec2(.46,.08),.05,-.45);
    vec3 color=chrome;
    float sun=dot(n,normalize(vec3(-.38,.8,.42)));
    float light=smoothstep(-.8,.72,sun);
    float gloss=1.;
    vec3 milk=mix(vec3(.64,.42,.55),vec3(1.,.992,.954),light)+.115*(chrome-.4);
    if(finish==${finish.pink}){
      vec3 pink=mix(vec3(.71,.004,.20),vec3(1.,.236,.54),smoothstep(-.65,.63,sun));
      pink+=vec3(.28,.22,.21)*(chrome.r-.46);
      pink+=vec3(.15,.16,.13)*pow(max(0.,dot(d,normalize(vec3(-.30,.64,.7)))),5.);
      pink+=vec3(.24,.09,.19)*smoothstep(.4,.9,-d.y);
      pink+=vec3(.10,.06,.12)*smoothstep(.25,.97,-d.z);
      color=pink;
    }else if(finish==${finish.foil} || finish==${finish.candy}){
      vec3 violet=mix(vec3(.27,.064,.58),vec3(.76,.52,.996),light)+.39*(chrome-.46);
      color=violet;
      if(finish==${finish.candy}){
        float band=cos(17.5*(vLocal.x+.43*vLocal.y+.21*vLocal.z));
        color=mix(color,milk,smoothstep(.03,.13,band));
        color=mix(color,vec3(.89,.35,.82)+.30*(chrome-.48),1.-smoothstep(-.99,-.92,band));
        color*=1.-.33*smoothstep(.46,.66,abs(vLocal.x));
      }else{
        color=mix(violet,chrome,.19);
        color*=.69+.38*smoothstep(.66,.93,vLocal.x);
      }
    }else if(finish==${finish.swirl}){
      float r=length(vLocal.xy);
      float u=${tau*winding/.706}*r+atan(vLocal.y,vLocal.x+.00001);
      float band=sin(u-.205);
      vec3 berry=mix(vec3(.71,.004,.12),vec3(1.,.13,.37),light)+.26*(chrome-.48);
      color=mix(berry,milk,smoothstep(.11,.23,band));
      color=mix(color,vec3(1.,.55,.65),.9*smoothstep(.93,.985,-band));
      color*=1.-.19*smoothstep(.6,.996,cos(u));
      gloss=.71;
    }else if(finish==${finish.stick}){
      color=milk*(1.-.29*smoothstep(.23,.41,vLocal.y));
      gloss=.24;
    }else if(finish==${finish.berry}){
      color=mix(vec3(.392,.002,.07),vec3(.993,.018,.116),light);
      color+=vec3(.36,.1,.18)*(chrome.r-.46);
      color+=vec3(.34,.026,.057)*smoothstep(.26,.9,-d.y);
      color+=vec3(.12,.06,.02)*smoothstep(.6,.98,-d.z);
      color*=1.-.38*smoothstep(.64,.84,vLocal.y);
    }else if(finish==${finish.leaf} || finish==${finish.stem}){
      color=mix(vec3(.008,.165,.074),vec3(.46,.93,.34),light)+.27*(chrome-.48);
      if(finish==${finish.stem})color*=vec3(.46,.56,.67);
      gloss=.62;
    }
    float lights=key*.92+strip*.85+rim*.98+base*.65+hair*.96+top*.68+bulb*.73+point*.8;
    color=mix(color,vec3(1.,1.,.99),clamp(lights*gloss,0.,1.));
    color+=.26*pow(max(0.,dot(normalize(vec3(-.6,.7,.36)),d)),25.);
    color=mix(color,vec3(1.,.95,.96),.67*f);
    gl_FragColor=vec4(color,1.);
  }`
// На каждой позиции меняем содержимое одной сцены. У всех обложек
// свои углы покоя, в том числе при отключении движения в системе.
function inflated(heart){
  const group=new T.Group()
  part(group,inflate(heart),heart?finish.pink:finish.silver)
  return group
}
const pairs=[
  [{name:'heart',build:()=>inflated(true),roll:-.31,yaw:.24},{name:'star',build:()=>inflated(false),roll:.39,yaw:-.32}],
  [{name:'candy',build:candy,roll:.607,yaw:.08,size:.917},{name:'lollipop',build:lollipop,roll:-.55,yaw:-.24}],
  [{name:'cherries',build:cherries,roll:-.29,yaw:.14},{name:'bolt',build:lightning,roll:-.17,yaw:-.29}]
]
const clamp=x=>Math.max(0,Math.min(1,x))
let slide=Number(cover.dataset.slide),shift=null
function pose(slot,ms){
  if(!shift||reduce.matches)return {slide,scale:1,twist:0}
  const elapsed=(ms-shift.start)/shift.speed-slot*58
  if(elapsed<222){
    const t=clamp(elapsed/222)**2
    return {slide:shift.from,scale:1-t,twist:-shift.direction*t}
  }
  const u=clamp((elapsed-222)/570)
  const t=(1-u)**3
  return {slide,scale:1-t*(1-2*u),twist:shift.direction*t}
}
function newFoil(slot){
  const target=document.querySelector(slot?'.foil.star':'.foil.heart')
  const canvas=document.createElement('canvas')
  const context=T&&canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'})
  let index=-1
  if(!context)return ({slide,scale,twist})=>{
    if(slide!==index)target.dataset.piece=pairs[index=slide][slot].name
    target.style.transform=twist?`translate(-50%,-50%) rotate(${twist*.8}rad) scale(${scale})`:''
  }
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.28,1.28,1.28,-1.28,.01,12)
  camera.position.z=5
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const resize=()=>{
    const s=Math.min(670,Math.round(target.offsetWidth*Math.max(1.6,devicePixelRatio)))
    if(canvas.width!==s||canvas.height!==s){
      renderer.setSize(s,s,false)
      if(reduce.matches)requestAnimationFrame(resume)
    }
  }
  new ResizeObserver(resize).observe(target);resize()
  target.appendChild(canvas)
  canvas.addEventListener('webglcontextlost',()=>target.classList.remove('ready'))
  canvas.addEventListener('webglcontextrestored',resume)
  let x=0,y=0,model
  return ({slide,scale,twist},time,dt)=>{
    const item=pairs[slide][slot]
    if(index!==slide){
      if(model)scene.remove(model)
      model=item.model??=item.build()
      scene.add(model)
      target.dataset.piece=item.name
      index=slide
    }
    const t=time*(slot?.9:1.12)+(slot?1.25:.6)
    const w=1-Math.exp(-dt*3.8)
    x+=(pointerX-x)*w;y+=(pointerY-y)*w
    const r=model.rotation
    r.z=item.roll+Math.sin(t)*.12+(slot?-.15:.12)*x+twist*(slot?-.86:.9)
    r.y=item.yaw+(Math.cos(t*1.35)*.19+x*.34)*(slide?.62:1)+twist*1.5
    r.x=(slot?.05:-.19)+(Math.sin(t*.85)*.21-y*.4)*(slide?.66:1)-twist*.32
    model.position.y=.069*Math.sin(t*1.12)
    model.position.x=.045*Math.cos(t)+twist*.24
    model.scale.setScalar(Math.max(scale,.0001)*(item.size||1))
    if(context.isContextLost())return
    renderer.render(scene,camera)
    if(!target.classList.contains('ready'))target.classList.add('ready')
  }
}
let prev=0,clock=0,frame=0
const foils=[newFoil(0),newFoil(1)]
const live=!!cover.querySelector('.foil canvas')
function tick(ms){
  frame=0
  if(!on||document.hidden||document.getElementById('panel').open||document.documentElement.classList.contains('swiping'))return
  const dt=Math.min(.06,(ms-prev)/1000)
  if(dt>=1/62||!prev||reduce.matches||!live){
    prev=ms
    if(!reduce.matches)clock+=dt
    if(shift&&(reduce.matches||ms-shift.start>=850*shift.speed))shift=null
    foils.forEach((paint,i)=>paint(pose(i,ms),clock,dt))
  }
  if(!reduce.matches&&(live||shift))frame=requestAnimationFrame(tick)
}
function resume(){if(!frame)frame=requestAnimationFrame(tick)}
cover.addEventListener('pointermove',ev=>{
  if(ev.pointerType!=='mouse'||reduce.matches)return
  pointerX=ev.clientX/innerWidth*2-1;pointerY=ev.clientY/innerHeight*2-1
})
cover.addEventListener('pointerleave',()=>{pointerX=pointerY=0})
cover.addEventListener('foilshift',({detail})=>{
  shift={from:slide,direction:detail.direction,speed:detail.speed,start:performance.now()}
  slide=detail.slide
  resume()
})
new IntersectionObserver(([entry])=>{on=entry.isIntersecting;if(on)resume()}).observe(cover)
new MutationObserver(resume).observe(document.getElementById('panel'),{attributes:true,attributeFilter:['open']})
document.addEventListener('visibilitychange',resume)
document.addEventListener('edn:rest',resume)
window.addEventListener('resize',resume)
reduce.addEventListener('change',resume)
resume()
})()

