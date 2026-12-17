/* Литые формы обложки. Контуры замкнуты, толщина плавно убывает к кромке. */
(()=>{
'use strict'
if(!window.THREE) return
const T=THREE, tau=2*Math.PI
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
const vs=`
  varying vec3 vNorm;
  varying vec3 vEye;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vNorm=normalMatrix*normal;
    vEye=vec3(-p.xy,5.-p.z*.35);
    gl_Position=projectionMatrix*p;
  }
`
const fs=`
  varying vec3 vNorm;
  varying vec3 vEye;
  uniform bool lacquer;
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
    vec3 n=normalize(vNorm),v=normalize(vEye);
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
    if(lacquer){
      float sun=dot(n,normalize(vec3(-.38,.8,.42)));
      vec3 pink=mix(vec3(.71,.004,.20),vec3(1.,.236,.54),smoothstep(-.65,.63,sun));
      pink+=vec3(.28,.22,.21)*(chrome.r-.46);
      pink+=vec3(.15,.16,.13)*pow(max(0.,dot(d,normalize(vec3(-.30,.64,.7)))),5.);
      pink+=vec3(.24,.09,.19)*smoothstep(.4,.9,-d.y);
      pink+=vec3(.10,.06,.12)*smoothstep(.25,.97,-d.z);
      color=pink;
    }
    float lights=key*.92+strip*.85+rim*.98+base*.65+hair*.96+top*.68+bulb*.73+point*.8;
    color=mix(color,vec3(1.,1.,.99),clamp(lights,0.,1.));
    color+=.26*pow(max(0.,dot(normalize(vec3(-.6,.7,.36)),d)),25.);
    color=mix(color,vec3(1.,.95,.96),.67*f);
    gl_FragColor=vec4(color,1.);
  }`
function newFoil(heart){
  const target=document.querySelector(heart?'.foil.heart':'.foil.star')
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.28,1.28,1.28,-1.28,.01,12)
  camera.position.z=5
  const material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{lacquer:{value:heart}}})
  const mesh=new T.Mesh(inflate(heart),material)
  scene.add(mesh)
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'})
  if(!context)return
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
  const r=mesh.rotation
  let x=0,y=0,over=0
  return (time,dt,spin)=>{
    const t=time*(heart?1.12:.9)+(heart?.6:1.25)
    const w=1-Math.exp(-dt*3.8)
    x+=(pointerX-x)*w;y+=(pointerY-y)*w
    over+=(spin-over)*w
    r.z=(heart?-.31:.39)+Math.sin(t)*.12+(heart?.12:-.15)*x+(heart?.56*Math.sin(over*3.141593):-over*1.25663)
    r.y=(heart?.24:-.32)+Math.cos(t*1.35)*.19+x*.34
    r.x=(heart?-.19:.05)+Math.sin(t*.85)*.21-y*.4
    mesh.position.y=.069*Math.sin(t*1.12)
    mesh.position.x=.045*Math.cos(t)
    renderer.render(scene,camera)
    if(!target.classList.contains('ready'))target.classList.add('ready')
  }
}
const foils=[newFoil(true),newFoil(false)].filter(Boolean)
if(!foils.length)return
let prev=0, clock=0, spin=0, frame=0
function tick(ms){
  frame=0
  if(!on||document.hidden||document.getElementById('panel').open)return
  const dt=Math.min(.06,(ms-prev)/1000)
  if(dt>=1/62||!prev||reduce.matches){
    prev=ms
    if(!reduce.matches)clock+=dt
    for(const paint of foils)paint(clock,dt,spin)
  }
  if(!reduce.matches)frame=requestAnimationFrame(tick)
}
function resume(){if(!frame)frame=requestAnimationFrame(tick)}
cover.addEventListener('pointermove',ev=>{
  if(ev.pointerType!=='mouse'||reduce.matches)return
  pointerX=ev.clientX/innerWidth*2-1;pointerY=ev.clientY/innerHeight*2-1
})
cover.addEventListener('pointerleave',()=>{pointerX=pointerY=0})
cover.addEventListener('foilshift',e=>spin+=e.detail)
new IntersectionObserver(([entry])=>{on=entry.isIntersecting;if(on)resume()}).observe(cover)
new MutationObserver(resume).observe(document.getElementById('panel'),{attributes:true,attributeFilter:['open']})
document.addEventListener('visibilitychange',resume)
window.addEventListener('resize',resume)
reduce.addEventListener('change',resume)
resume()
})()

