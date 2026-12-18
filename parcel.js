/* Коробка E.D.N. Размеры нормированы по фотографии IMG_1960.
   Y — вверх, передняя стенка обращена к +Z, крышка на задней линии сгиба. */
(()=>{
'use strict'
const {min,max,sin,cos,abs,exp,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>max(0,min(1,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const asset=n=>window.EDN_MEDIA?.[n]||window.EDN_KNIT?.[n]||'assets/'+n+'.webp'
const drawer=document.querySelector('#panel')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const W=8.6,D=6.84,H=2.13,half=W/2,deep=D/2
const begin=-.69,duration=3.64

// Края высечки. Сегменты сосредоточены у кромок, центральные грани плоские.
function panel(T,w,h,d,r,uv){
 const g=new T.BoxGeometry(1,1,1,5,5,5)
 const pos=g.attributes.position,ns=g.attributes.normal,tex=g.attributes.uv
 const size=new T.Vector3(w/2,h/2,d/2)
 const inset=size.clone().addScalar(-r)
 const point=new T.Vector3(),center=point.clone(),delta=point.clone(),axis=point.clone()
 const edge=(x,l)=>Math.sign(x)*(l-r*Math.round(5*(.5-abs(x)))*.5)
 const [u,v,s,t]=uv||[0,0,1,1]
 for(let i=0;i<pos.count;i++){
   point.set(edge(pos.getX(i),size.x),edge(pos.getY(i),size.y),edge(pos.getZ(i),size.z))
   center.x=Math.sign(point.x)*min(abs(point.x),inset.x)
   center.y=Math.sign(point.y)*min(abs(point.y),inset.y)
   center.z=Math.sign(point.z)*min(abs(point.z),inset.z)
   delta.subVectors(point,center).normalize()
   point.copy(center).addScaledVector(delta,r)
   axis.fromBufferAttribute(ns,i)
   let across=axis.x?-axis.x*point.z/d:axis.z?axis.z*point.x/w:point.x/w
   let up=axis.y?-axis.y*point.z/d:point.y/h
   // Короткое ребро берёт только край листа, без повторного логотипа.
   if(w<.25)across=axis.x?across:across*w/d-.47
   if(h<.2)up=axis.y?up:up*h/d+.47
   if(d<.2)across=axis.x?across*d/w-.47:across
   tex.setXY(i,u+s*(.5+across),v+t*(.5+up))
   ns.setXYZ(i,delta.x,delta.y,delta.z)
   pos.setXYZ(i,point.x,point.y,point.z)
 }
 g.clearGroups()
 return g
}
function paperGrain(T){
 const N=256,bytes=new Uint8Array(N*N)
 let seed=341
 for(let i=0;i<bytes.length;i++){
   seed=1664525*seed+1013904223>>>0
   bytes[i]=seed>>>24
 }
 const map=new T.DataTexture(bytes,N,N,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(6,5)
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipMapLinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}
// Мягкие контактные тени без дополнительного прохода по всем нитям пряжи.
function shadow(T,parent,width,depth,blur,opacity,color='#392036'){
 const el=document.createElement('canvas'),s=46
 el.width=Math.ceil((width+blur*5)*s);el.height=Math.ceil((depth+blur*5)*s)
 const ctx=el.getContext('2d')
 ctx.filter='blur('+(blur*s)+'px)'
 ctx.fillStyle=color
 ctx.beginPath()
 ctx.roundRect((el.width-width*s)/2,(el.height-depth*s)/2,width*s,depth*s,min(.36,blur)*s)
 ctx.fill()
 const map=new T.CanvasTexture(el)
 map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false})
 const plane=new T.Mesh(new T.PlaneGeometry(el.width/s,el.height/s),mat)
 plane.rotation.x=-PI/2;plane.renderOrder=-2
 parent.add(plane)
 return plane
}
// Узкая резаная бумага. У каждой ленты своё направление волокон, мелкие
// заломы и более длинная дуга. Все ленты рисуются одной геометрией.
function paperFill(T,parent){
 let seed=19602026
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const between=(a,b)=>mix(a,b,random())
 const range=(x,r)=>min(r,max(-r,x))
 const inks=[
   [0xfff9f1,16],[0xffc1d5,18],[0xff95ab,7],[0xf76360,5],
   [0xffcf6c,9],[0xffee9e,13],[0xffaf53,6],[0xafeee3,11],
   [0x8bddf5,9],[0x5266b3,3],[0xd5c0fa,3]
 ].map(([hex,n])=>[new T.Color(hex),n])
 const pos=[],tint=[],index=[],uv=[],sweat=[],dress=[],spring=[]
 const X=half-.365,Z=deep-.183
 // Ограничиваем высоту у линии вклейки. Середина остаётся воздушной.
 const width=128,grid=new Float32Array(width*width)
 const cell=(x,y,z)=>Math.round(64+(x+.57*y)*10.7)+width*Math.round(64+(z-.41*y)*10.7)
 const highPoint=(x,y,z)=>{
    const k=cell(x,y,z)
    if(y>grid[k])grid[k]=y
 }
 const a=new T.Vector3(),lateral=new T.Vector3(),normal=new T.Vector3()
 const xyz=new T.Vector3()
 // Сгиб расходится к соседним звеньям. Стягиваем растянутые участки
 // по средней линии, оставляя бумаге возможность мяться и укорачиваться.
 const link=new T.Vector3(),left=new T.Vector3(),right=new T.Vector3()
 function relax(offset,path,target){
   for(let pass=0;pass<4;pass++)for(let n=1;n<path.length;n++){
     const j=pass%2?n:path.length-n
     const k=offset+6*j
     left.fromArray(target,k-6).add(xyz.fromArray(target,k-3)).multiplyScalar(.5).add(path[j-1])
     right.fromArray(target,k).add(xyz.fromArray(target,k+3)).multiplyScalar(.5).add(path[j])
     link.subVectors(right,left)
     const len=link.length(),rest=path[j].distanceTo(path[j-1])
     if(len<rest*1.07||len<1e-5)continue
     link.multiplyScalar(.47*(len-rest)/len)
     for(let i=k-6;i<k+6;i+=3){
       const s=i<k?1:-1
       target[i]=range(pos[i]+target[i]+s*link.x,3.98)-pos[i]
       target[i+1]=max(.176,min(1.973,pos[i+1]+target[i+1]+s*link.y))-pos[i+1]
       target[i+2]=range(pos[i+2]+target[i+2]+s*link.z,3.289)-pos[i+2]
     }
   }
 }
 const count=1010
 for(let n=0;n<count;n++){
   // Уровни перемешаны по оттенкам. Длина, шаг гофры и степень скрутки различаются.
   const layer=(n+random())/count
   let pick=random()*100,ink=inks[0][0]
   for(const [color,freq] of inks){if(pick<freq){ink=color;break}pick-=freq}
   const paper=ink.clone().multiplyScalar(between(.91,1.08))
   const radius=between(.028,.046),step=between(.101,.171)
   const spans=15+Math.floor(random()*18),wave=between(.27,.56)
   const path=[],angles=[]
   let x=between(-X,X),z=between(-Z,Z),angle=between(0,PI*2)
   let drift=between(-.36,.36),roll=between(-.96,.96),twist=between(-.21,.21)
   const phase=between(-PI,PI),crimp=between(.018,.056),kink=between(.031,.271)
   const base=pos.length/3,flex=between(.64,1.16)
   for(let j=0;j<=spans;j++){
     const alt=j%2?1:-1
     const rumple=.096*sin(x*2.7+1.29*z)+.072*cos(2.56*z-.98*x)
     const arc=.128*sin(phase+j*wave)+.048*sin(phase*2+.73*j)
     const y=.411+1.149*layer+rumple*.86+arc+alt*crimp*between(.54,1.27)+between(-.014,.014)
     path.push(new T.Vector3(x,y,z))
     angles.push(roll+.13*alt*sin(.44*j+phase))
     drift=range(drift*.94+between(-.108,.108),.53)
     angle+=drift+alt*kink*2+between(-.134,.134)
     twist=range(.94*twist+between(-.089,.089),.32)
     roll+=twist+between(-.12,.12)
     const stride=step*between(.76,1.23)
     x+=stride*cos(angle);z+=stride*sin(angle)
     if(abs(x)>X){
        x=Math.sign(x)*(2*X-abs(x));angle=PI-angle;drift=-drift
     }
     if(abs(z)>Z){
        z=Math.sign(z)*(2*Z-abs(z));angle=-angle;drift=-drift
     }
   }
   for(let j=0;j<=spans;j++){
     const p=path[j],next=path[min(j+1,spans)],prev=path[max(0,j-1)]
     a.subVectors(next,prev).normalize()
     lateral.set(-a.z,0,a.x).normalize()
     normal.crossVectors(lateral,a)
     lateral.multiplyScalar(cos(angles[j])).addScaledVector(normal,sin(angles[j])).multiplyScalar(radius)
     highPoint(p.x,p.y,p.z)
     highPoint((p.x+prev.x)/2,(p.y+prev.y)/2,(p.z+prev.z)/2)
     const k=base+2*j
     if(j)index.push(k-2,k,k-1,k-1,k,k+1)
     const tail=1-smooth(0,5,min(j,spans-j))
     for(const sign of [-1,1]){
       xyz.copy(p).addScaledVector(lateral,sign)
       const x=xyz.x,z=xyz.z,y=min(1.945,max(.212,xyz.y))
       pos.push(x,y,z)
       tint.push(paper.r,paper.g,paper.b)
       uv.push(.5+.5*sign,j+phase)
       highPoint(x,y,z)
       const u=abs(x),v=abs(z+.03),sx=Math.sign(x),sz=Math.sign(z)
       const roomX=3.979-u,roomZ=3.288-v
       const edge=smooth(1.61,2.77,u)*(1-smooth(2.86,4,u))
       const end=smooth(2.38,3.01,v)
       const loft=smooth(.2,1.65,y),kick=(.42+.58*loft)*flex
       // Края приподнимаются и расходятся. За пределы стенок бумага не выходит.
       const spread=sx*min(max(0,roomX)*.53,(.224+.105*tail)*edge*kick)
       const push=sz*min(max(0,roomZ)*.52,.118*end*kick)
       const lift=min((H-.128-y)*.54, (.245*edge+.121*end)*kick)
       const corner=.29*smooth(1.92,2.83,-z)
       for(const target of [sweat,dress]){
         const frock=target===dress
         const side=frock?2.36-.4*exp(-z*z*.66):2.54
         const dx=u-side+corner,dz=v-(frock?2.875:2.965)
         const dist=max(dx,dz)+.11*exp(-15*(dx-dz)*(dx-dz))
         const press=1-smooth(-.36,.52,dist+.17*(flex-.85)+.055*sin(phase+.55*j))
         const loaded=.176+(y-.176)*(.125+.153*smooth(1.7,-1.7,z))
         target.push(spread,(loaded-y)*press+(1-press)*lift,push)
       }
       const rebound=(.65+.35*sin(phase+.37*j))*(1+.29*tail)
       spring.push(spread*.41*rebound,lift*.76*rebound,push*.45*rebound)
     }
   }
   relax(base*3,path,sweat)
   relax(base*3,path,dress)
 }
 // Скользящий свет слева и тень от соседних полосок. Рельеф высот
 // строится один раз, никаких карт теней на каждом кадре анимации.
 for(let i=0;i<pos.length;i+=3){
   const x=pos[i],y=pos[i+1],z=pos[i+2],cellId=cell(x,y,z)
   let cover=0
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
     const dy=grid[cellId+j*width+k]-y
     cover+=smooth(.01,.38,dy)*(j===0&&k===0?4:1)
   }
   const edge=1-.31*smooth(3.35,4,abs(x))-.24*smooth(2.72,3.32,abs(z))
   const depth=.39+.68*smooth(.32,1.54,y)
   const value=edge*depth*(1-.34*cover/12)
   tint[i]*=value;tint[i+1]*=value;tint[i+2]*=value
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(index)
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 geo.computeVertexNormals()
 geo.morphTargetsRelative=true
 geo.morphAttributes.position=[sweat,dress,spring].map((points,i)=>{
    const attr=new T.Float32BufferAttribute(points,3)
    attr.name=['Свитшот','Платье','Смещение у стенок'][i]
    return attr
 })
 const paper=new T.MeshStandardMaterial({roughness:.94,vertexColors:true,side:T.DoubleSide})
 const occlusion={value:new T.Vector4()}
 paper.onBeforeCompile=shader=>{
   shader.uniforms.contact=occlusion
   shader.vertexShader='uniform vec4 contact;\nvarying vec2 fibre;\n'+shader.vertexShader.replace('#include <morphtarget_vertex>',`
     #include <morphtarget_vertex>
     fibre=uv;
     // Верхние петли встречают ткань раньше, нижние и боковые реагируют позже.
     float low=1.-smoothstep(.26,1.66,position.y);
     float side=smoothstep(1.86,3.6,abs(position.x));
     float delay=.29*low+.18*side+.041*(1.+sin(.47*uv.y+position.z));
     float bend=smoothstep(delay,.84+.16*low,contact.w);
     transformed=mix(position,transformed,bend/max(.0001,contact.w));
     transformed=clamp(transformed,vec3(-3.979,.172,-3.288),vec3(3.979,2.035,3.288));
     float edge=abs(transformed.x)-(2.55-contact.z*(.18+.37*exp(-.65*transformed.z*transformed.z)));
     float nearCloth=1.-smoothstep(.0,.96,max(edge,abs(transformed.z)-2.94));
     float cover=1.-smoothstep(-2.,3.8,transformed.z+contact.y*6.);
     vColor.rgb*=(1.-.52*nearCloth*contact.x)*(1.-.66*cover);
   `)
   shader.fragmentShader='varying vec2 fibre;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     vec3 face=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
     normal=normalize(mix(face,normal,.68));
     float rim=smoothstep(.72,1.,abs(2.*fibre.x-1.));
     float grain=cos(fibre.x*55.+sin(.88*fibre.y))*sin(3.1*fibre.y);
     diffuseColor.rgb*=1.+.102*rim+.04*grain;
   `)
 }
 const fill=new T.Mesh(geo,paper)
 fill.castShadow=fill.receiveShadow=true
 fill.name='Бумажный наполнитель'
 parent.add(fill)
 return (pressure,recoil,open,shade,frock)=>{
   fill.visible=open>.01
   fill.morphTargetInfluences[0]=frock?0:pressure
   fill.morphTargetInfluences[1]=frock?pressure:0
   fill.morphTargetInfluences[2]=recoil
   occlusion.value.set(shade,open,Number(frock),pressure)
 }
}
function innerLid(T,lid,grain){
 const geo=new T.PlaneGeometry(W-.107,D,78,62)
 const uv=geo.attributes.uv,tint=[]
 for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=uv.getY(i)
   const edge=min(u,1-u),rim=min(v,1-v)
   const ao=.42*exp(-28*edge)+.24*exp(-24*rim)+.13*exp(-7*edge)+.12*v
   const value=1.15-ao+.028*sin(141*v+u)*exp(-9*rim)
   tint.push(value,value*.988,value*.98)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 const inner=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xfff7f0,roughness:.95,vertexColors:true,bumpMap:grain,bumpScale:.012}))
 inner.rotation.x=PI/2;inner.position.set(0,-.013,deep+.014)
 lid.add(inner)
}
function carton(T,art){
 const base=new T.Group(),lid=new T.Group(),flap=new T.Group(),leaf=[]
 base.add(lid);lid.add(flap)
 lid.position.set(0,H,-deep)
 flap.position.set(0,.01,D+.013)
 const grain=paperGrain(T)
 const stock=(color,map=null,roughness=.85)=>new T.MeshStandardMaterial({color,map,roughness,bumpMap:grain,bumpScale:.006})
 const flower=stock(0xffffff,art,.74),liner=stock(0xfff5ec),trim=stock(0xc69acf)
 const kraft=stock(0xb68c6e),fold=stock(0x7d567d),seam=stock(0xe4c3a9)
 const frontUV=[.016,.016,.968,.269],sideUV=[.096,.722,.798,.271]
 function cut(parent,mat,w,h,d,x,y,z,r=.022,uv){
   const mesh=new T.Mesh(panel(T,w,h,d,min(r,.48*min(w,h,d)),uv),mat)
   mesh.position.set(x,y,z);parent.add(mesh)
   return mesh
 }
 // Самосборное дно, двойные боковые стенки с видимым торцом картона.
 cut(base,trim,W-.02,.101,D-.025,0,.048,0,.035)
 cut(base,stock(0xb39497),W-.19,.06,D-.13,0,.119,0).receiveShadow=true
 for(const dir of [-1,1]){
   cut(base,flower,W-.17,H-.015,.084,0,H*.5,dir*(deep-.05),.033,frontUV)
   cut(base,liner,W-.25,H-.106,.027,0,H*.5,dir*(deep-.103)).receiveShadow=true
   cut(base,flower,.116,H-.016,D,dir*(half-.058),H*.5,0,.045,sideUV)
   cut(base,liner,.095,H-.12,D-.2,dir*(half-.179),H*.5,-.009,.032).receiveShadow=true
   cut(base,trim,.197,.057,D-.08,dir*(half-.11),H-.048,0,.023)
   cut(base,kraft,.014,H-.14,.016,dir*(half-.093),H/2,deep-.001)
   cut(base,fold,.095,.023,D-.055,dir*(half-.054),H-.014,0,.01)
   cut(base,seam,W-.455,.016,.022,0,H-.046,dir*(deep-.101))
 }
 const settle=paperFill(T,base)
 // Полотно крышки, подворот лицевой стенки и две боковые створки.
 cut(lid,flower,W+.027,.106,D+.11,0,.059,deep+.015,.046)
 cut(lid,liner,W-.103,.026,D+.003,0,.003,deep+.016,.011)
 innerLid(T,lid,grain)
 cut(lid,seam,W-.16,.026,.057,0,.005,.089)
 cut(lid,trim,W-.028,.065,.09,0,.055,.006)
 cut(flap,flower,W+.006,H-.022,.106,0,-H/2+.065,.011,.043,frontUV)
 cut(flap,liner,W-.101,H-.167,.017,0,-H/2+.059,-.048)
 cut(flap,kraft,W-.069,.026,.079,0,-H+.076,.011)
 for(const dir of [-1,1]){
   const tab=new T.Group();leaf.push(tab);lid.add(tab)
   tab.position.set(dir*(half-.281),.007,deep-.025)
   cut(tab,liner,.073,1.25,D-.304,0,-.619,0,.023)
   cut(tab,kraft,.061,.021,D-.322,0,-1.257,0)
   cut(tab,seam,.061,1.22,.024,0,-.638,deep-.156)
   cut(flap,trim,.086,H-.18,.41,dir*(half-.046),-H/2+.093,-.159,.032)
 }
 const shade=shadow(T,base,W-.16,D-.14,.16,.29),soft=shadow(T,base,W-.35,D-.5,.62,.22)
 shade.position.set(.05,-.036,.025);soft.position.set(.23,-.065,.16)
 function foldTo(open,drop,flight,pressure=0,recoil=0,frock=false){
   lid.rotation.x=-open*1.96
   flap.rotation.x=-smooth(.08,.58,open)*.82
   for(let i=0;i<leaf.length;i++)leaf[i].rotation.z=(2*i-1)*smooth(.085,.62,open)*.18
   shade.material.opacity=.32*(1-flight);soft.material.opacity=.24*(1-flight)
   settle(pressure,recoil,open,smooth(.39,1,drop),frock)
 }
 return {base,foldTo}
}

async function studio(){
 const T=window.THREE
 if(!T||!window.EDNStudio)throw Error('WebGL')
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!context)throw Error('WebGL')
 await window.EDNStudio.sources()
 const print=new T.Texture(await textureImage('carton-print'))
 print.needsUpdate=true
 print.colorSpace=T.SRGBColorSpace
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 print.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy())
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,6,-6,.1,95)
 const root=new T.Group(),pivot=new T.Group(),box=carton(T,print)
 const form=window.EDNStudio.makeForm(renderer,false,true)
 scene.add(root);root.add(pivot);pivot.add(box.base,form.group)
 const light=new T.HemisphereLight(0xfffafc,0xceb7bd,1.31)
 const key=new T.DirectionalLight(0xfff8f2,2.1)
 const direction=new T.Vector3(-5.4,8.5,4.7)
 key.target=box.base
 key.castShadow=true
 key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-5.5,right:5.5,bottom:-5.5,top:5.5,near:3,far:19})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.bias=-.00034
 key.shadow.normalBias=.007
 key.shadow.radius=2
 const fill=new T.DirectionalLight(0xe4eaff,.94)
 fill.position.set(6,4,-4.5)
 scene.add(light,key,fill)
 let width,height,margin=0,tx=0,ty=0,head,foot
 function size(w,h,top,x,y,upper,lower){
   margin=top;tx=x;ty=y
   head=upper;foot=lower
   if(width===w&&height===h)return
   width=w;height=h
   renderer.setPixelRatio(min(max(devicePixelRatio,1.65),2.25,1680/max(w,h)))
   renderer.setSize(w,h,false)
 }
 // Основной пролёт и управляемый просмотр используют одну сцену.
 function render(time,view=null){
   const reveal=smooth(-.66,-.13,time),arrival=smooth(.03,.54,time)
   const opening=view?view.open:reveal*(1-smooth(1.98,2.63,time))
   const flying=view?0:smooth(3.0,duration,time)
   const start=smooth(begin,-.12,time),approach=smooth(.6,1.67,time)
   const left=smooth(.48,1.05,time),right=smooth(.60,1.16,time)
   const hem=smooth(.86,1.42,time)
   const fall=clamp((time-1.11)/.74)
   const drop=1-(1-fall)**3*(1+3*fall)
   const seated=.083*sin(PI*smooth(1.63,1.93,time))
   const garmentY=mix(7.32,1.48,drop)-seated+1.72*(1-arrival)
   const frock=window.EDN_LOOKS[form.displayed]?.dress
   const pressure=clamp(((frock?2.69:2.81)-garmentY)/(frock?1.21:1.33))
   const elapsed=max(0,time-1.552)
   const recoil=pressure*sin(19*elapsed)*exp(-6*elapsed)*1.95
   const landing=view?0:smooth(.93,1.81,time)*(1-smooth(2.0,2.7,time))
   const lidFocus=smooth(2.03,2.70,time),showLid=view?1-opening:1-reveal+lidFocus
   const angle=view?view.angle:(.18-.37*reveal+.29*approach+.206*lidFocus-.09*smooth(2.4,3.15,time)+.46*flying)
   const lift=view?view.lift:0
   const elevation=mix(1.065,.895,showLid)+lift-.19*(1-start)-.16*flying-.105*landing
   const up=cos(elevation),out=sin(elevation)
   camera.position.set(0,32*out,32*up)
   camera.lookAt(0,0,0)
   // Запас под раскрытую крышку и под подпись на экранах любой пропорции.
   const usable=max(100,foot?foot-head:height-margin-min(202,height*.27))
   const turn=view?opening*abs(sin(angle)):0
   const span=max(mix(12.88,12.02,showLid)+3.3*turn-.94*landing,
       width/usable*(mix(view?15.6:14.45,view?10.3:9.33,showLid)+3.3*turn+(view?1.21*abs(sin(2*angle)):0)))
   const k=span/width
   camera.right=span/2;camera.left=-camera.right
   camera.top=height*k/2;camera.bottom=-camera.top
   camera.updateProjectionMatrix()
   const center=foot?(head+foot)*.5:(height+margin)*.5-9
   const displacement=((height/2-center)*(1-flying)+(height/2-ty)*flying)*k+sin(PI*flying)*1.12
   root.position.set((tx-width*.5)*k*flying+sin(PI*flying)*1.46,up*displacement,-out*displacement)
   root.scale.setScalar((.87+.13*start)*(1-.99*flying))
   pivot.rotation.set(.022*sin(PI*drop),angle,0,'YXZ')
   pivot.position.y=-H*.5
   const aim=view?opening*(1.45*cos(angle)+1.55-2.6*lift):mix(2.97*reveal,.05,lidFocus)
   const offset=aim+1.6*(1-start)
   pivot.position.x=view?opening*1.41*sin(angle):0
   pivot.position.y-=offset*up;pivot.position.z=offset*out
   // Отдельная дуга для каждого рукава, затем низ, затем мягкая посадка.
   const scale=mix(.852,.705,approach)
   form.crease.set(left*3.13,right*3.13,hem*3.115)
   form.shade.set(drop,opening)
   form.physics.cloth.set(.035*sin(PI*left),-.05*sin(PI*right),0,-.04*sin(PI*hem))
   form.physics.trim.set(.028*sin(PI*left),.047*sin(PI*right),.038*sin(PI*hem),.055*sin(PI*approach))
   form.group.scale.set(scale+.067*approach,scale,scale)
   form.group.position.set(.13*(1-approach)+(span*.5+6)*(1-arrival),garmentY,mix(1.43,1.14,approach))
   form.group.rotation.set(mix(-.83,-PI/2,approach),-.08*(1-approach),.114*(1-approach)-.42*(1-arrival),'YXZ')
   form.group.visible=opening>.003&&arrival>0
   box.foldTo(opening,drop,smooth(0,.47,flying),pressure,recoil,frock)
   box.base.getWorldPosition(key.position).add(direction)
   renderer.render(scene,camera)
 }
 async function load(look){
   if(form.displayed!==look.index)await form.dress(look.index)
 }
 function dispose(){
   form.dispose()
   const materials=new Set(),textures=new Set()
   box.base.traverse(obj=>{
     if(!obj.geometry)return
     obj.geometry.dispose()
     materials.add(obj.material)
   })
   for(const m of materials){
     if(m.map)textures.add(m.map)
     if(m.bumpMap)textures.add(m.bumpMap)
     m.dispose()
   }
   for(const t of textures)t.dispose()
   key.shadow.dispose()
   renderer.dispose()
   renderer.forceContextLoss()
 }
 return {canvas,load,render,size,dispose}
}
async function textureImage(key){
 const img=new Image()
 img.src=asset(key)
 await img.decode()
 return img
}

// Резервные кадры снимаются в той же сцене. Если WebGL недоступен,
// для каждой расцветки загружается только её собственная последовательность.
const frames=[-.68,-.50,-.37,-.25,-.11,.07,.17,.27,.39,.52,.65,.76,.87,.99,1.10,1.21,1.34,1.44,1.52,1.60,1.68,1.77,1.93,2.14,2.28,2.41,2.50,2.77]
async function stills(look){
 const img=await textureImage('parcel-'+look.index)
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 let w,h,center,area,tx,ty
 function size(width,height,margin,x,y,upper,lower){
   w=width;h=height;tx=x;ty=y
   center=(upper+lower)*.5;area=lower-upper
   canvas.width=w*1.6;canvas.height=h*1.6
 }
 function render(t,view){
   const f=view?0:smooth(3.0,duration,t)
   const frame=view?view.open>.5?frames.indexOf(1.93):frames.length-1:frames.reduce((n,a,i)=>abs(a-t)<abs(frames[n]-t)?i:n,0)
   const cx=mix(w/2,tx,f)+sin(PI*f)*w*.12
   const cy=mix(center,ty,f)-sin(PI*f)*w*.12
   const dw=min(w,area*.84)*(1-f)
   const dx=img.naturalWidth/4,dy=img.naturalHeight/(frames.length/4),dh=dw*dy/dx
   ctx.setTransform(1.6,0,0,1.6,0,0)
   ctx.clearRect(0,0,w,h)
   ctx.drawImage(img,(frame%4)*dx,(frame>>2)*dy,dx,dy,cx-dw/2,cy-dh/2,dw,dh)
 }
 return {canvas,render,size,stills:true}
}

let cache,releaseTimer,warmTimer,active=null,unavailable=false,loading
function clear(){
 const old=cache
 cache=null;loading=null
 old?.then(s=>s.dispose()).catch(()=>{})
}
function sleep(){
 clearTimeout(releaseTimer)
 releaseTimer=setTimeout(()=>{if(!active)clear()},25000)
}
function acquire(look){
 if(!cache){
   cache=studio()
   cache.then(s=>s.canvas.addEventListener('webglcontextlost',()=>{
     if(active?.stage===s)stop()
     if(cache)cache.then(current=>{if(s===current)clear()}).catch(()=>{})
   },{once:true})).catch(()=>{})
 }
 if(loading?.index!==look.index)loading={index:look.index,ready:cache.then(async s=>{await s.load(look);return s})}
 return loading.ready
}
function prepare(look){
 clearTimeout(warmTimer)
 if(reduced.matches||unavailable)return
 warmTimer=setTimeout(async()=>{
   try{
     const s=await acquire(look)
     if(!active&&loading?.index===look.index){
       s.size(240,360,0,0,0)
       s.render(.48)
     }
   }catch{unavailable=true;clear()}
   sleep()
 },370)
}
function stop(){
 clearTimeout(warmTimer)
 if(!active)return
 const a=active
 active=null
 cancelAnimationFrame(a.raf)
 clearTimeout(a.timeout)
 a.observer?.disconnect()
 a.layer.remove()
 a.body.inert=false
 if(a.focus?.isConnected)a.focus.focus({preventScroll:true})
 sleep()
}
function rotate(a){
 const {stage,layer,view}=a
 const area=layer.querySelector('.parcel-turn'),open=layer.querySelector('.parcel-lid')
 const hint=layer.querySelector('.parcel-guide')
 let point=null,angle=view.angle,lift=0,desired=0,last=0,speed=0
 function paint(now){
   if(active!==a)return
   a.raf=0
   const dt=min(.05,max(.002,(now-last)/1000))
   last=now
   const f=reduced.matches||stage.stills?1:1-exp(-12*dt)
   if(!point){angle+=speed*dt;speed*=exp(-dt*5.7)}
   view.angle+=(angle-view.angle)*f
   view.lift+=(lift-view.lift)*f
   view.open+=Math.sign(desired-view.open)*min(abs(desired-view.open),reduced.matches||stage.stills?1:dt*1.62)
   stage.render(2.78,{...view,open:smooth(0,1,view.open)})
   if(abs(view.angle-angle)>.001||abs(view.lift-lift)>.001||abs(desired-view.open)>.0001||(!point&&abs(speed)>.001))start()
 }
 function start(){if(!a.raf)a.raf=requestAnimationFrame(paint)}
 a.redraw=start
 open.disabled=false
 open.onclick=()=>{
   desired=1-desired
   open.textContent=desired?'Закрыть коробку':'Открыть коробку'
   open.setAttribute('aria-expanded',desired===1)
   if(desired){
      speed=0;angle=2*PI*Math.round(angle/(2*PI))+.055
      lift=.08
   }
   start()
 }
 if(stage.stills){hint.hidden=true;area.hidden=true;return}
 area.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return
   point={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp}
   speed=0
   area.setPointerCapture(e.pointerId)
 }
 area.onpointermove=e=>{
   if(e.pointerId!==point?.id)return
   const dx=(e.clientX-point.x)*PI*1.7/area.clientWidth
   angle+=dx
   lift=min(.31,max(-.46,lift+(e.clientY-point.y)*.0055))
   speed=reduced.matches?0:min(4,max(-4,dx*1000/max(10,e.timeStamp-point.t)))
   Object.assign(point,{x:e.clientX,y:e.clientY,t:e.timeStamp})
   start()
 }
 area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{
   if(e.pointerId!==point?.id)return
   if(e.timeStamp-point.t>75||e.type==='pointercancel')speed=0
   point=null;start()
 }
 area.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return
   e.preventDefault();speed=0
   if(e.key==='Home'){angle=.21;lift=0}
   if(e.key==='ArrowRight')angle+=PI/4
   if(e.key==='ArrowLeft')angle-=PI/4
   if(e.key==='ArrowUp')lift=min(.31,lift+.13)
   if(e.key==='ArrowDown')lift=max(-.46,lift-.13)
   start()
 }
}
async function play(look,h,inspect=false){
 stop()
 if(!drawer.open||!inspect&&reduced.matches)return
 clearTimeout(releaseTimer)
 const body=drawer.querySelector('.panel-body'),target=drawer.querySelector('.bag-target')
 const layer=document.createElement('div')
 layer.className='parcel'+(inspect?' inspecting':'')
 layer.innerHTML=`<div class="parcel-paper"></div>
  <div class="parcel-copy" role="status">
    <strong>${look.kind} <em>${look.name}</em></strong>
    <span>${look.color} &nbsp;·&nbsp; ${h} см</span>
  </div>
  <img class="parcel-poster" src="${asset('carton')}" alt="">
  ${inspect?'<div class="parcel-turn" tabindex="0" role="group" aria-label="Коробка E.D.N. Вращайте пальцем, мышью или стрелками"></div>':''}
  <div class="parcel-actions">
   ${inspect?'<span class="parcel-guide">Поверните коробку</span><button class="parcel-lid" aria-expanded="false" disabled>Открыть коробку</button>':''}
   <button class="parcel-end under">${inspect?'К корзине':'Пропустить'}</button>
  </div>`
 drawer.appendChild(layer)
 const a=active={layer,body,focus:document.activeElement,view:{open:0,angle:.22,lift:0}}
 body.inert=true
 const end=layer.querySelector('.parcel-end')
 const paper=layer.querySelector('.parcel-paper'),txt=layer.querySelector('.parcel-copy')
 const actions=layer.querySelector('.parcel-actions')
 end.onclick=stop
 end.focus({preventScroll:true})
 const resize=()=>{
   const r=drawer.getBoundingClientRect(),t=target.getBoundingClientRect()
   const top=drawer.querySelector('.panel-top').offsetHeight
   layer.style.setProperty('--top',top+'px')
   const pad=min(22,drawer.clientHeight*.023)
   a.stage?.size(drawer.clientWidth,drawer.clientHeight,top,t.x+t.width/2-r.x,t.y+t.height/2-r.y,txt.offsetTop+txt.offsetHeight+pad,actions.offsetTop-pad)
   a.redraw?.()
 }
 resize()
 function complete(){
   if(active!==a)return
   stop()
   if(!reduced.matches)target.animate([{scale:'1'},{scale:'1.28',color:'#ff2972',offset:.37},{scale:'1'}],{duration:420,easing:'ease-out'})
 }
 a.timeout=setTimeout(()=>{if(active===a)stop()},4200)
 let stage
 try{
   if(unavailable)throw Error('WebGL')
   stage=await acquire(look)
 }catch{
   if(active!==a)return
   unavailable=true;clear()
   try{stage=await stills(look)}catch{if(active===a)stop();return}
 }
 if(active!==a)return
 clearTimeout(a.timeout)
 a.stage=stage
 resize()
 stage.canvas.setAttribute('aria-hidden','true')
 stage.canvas.style.opacity=inspect?'1':'0'
 layer.appendChild(stage.canvas)
 a.observer=new ResizeObserver(resize)
 for(const el of [drawer,txt,actions])a.observer.observe(el)
 layer.classList.add('rendered')
 if(inspect){
   stage.render(2.78,a.view)
   rotate(a)
   return
 }
 let time=begin,last=0
 function frame(now){
   if(active!==a)return
   if(reduced.matches||time>=duration){complete();return}
   time+=last?min(.24,(now-last)/1000):0
   last=now
   stage.render(time)
   paper.style.opacity=1-smooth(3.14,3.51,time)
   txt.style.opacity=end.style.opacity=1-smooth(2.86,3.13,time)
   stage.canvas.style.opacity=smooth(begin,begin+.2,time)*(1-smooth(3.5,duration,time))
   a.raf=requestAnimationFrame(frame)
 }
 a.raf=requestAnimationFrame(frame)
}
window.EDNParcel={prepare,play,stop}
})()
