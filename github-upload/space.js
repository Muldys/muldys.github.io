(()=>{
const canvas=document.querySelector('.art')
let paused=false
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let frame,visible=false,still=false,tx=0,ty=0
const backdrop=document.createElement('div')
backdrop.className='art still'
backdrop.setAttribute('aria-hidden','true')
function fallback(){
 if(still)return
 still=true
 cancelAnimationFrame(frame)
 frame=0
 canvas.replaceWith(backdrop)
}
addEventListener('pointermove',e=>{
 if(paused||e.pointerType!=='mouse'||reduced.matches||document.hidden)return
 tx=e.clientX/innerWidth-.5
 ty=.5-e.clientY/innerHeight
 if(still && !frame){
  frame=requestAnimationFrame(()=>{
   frame=0
   backdrop.style.transform='translate3d('+tx*1.6+'%,'+ty*1.6+'%,0)'
  })
 }
},{passive:true})
// The sticky viewport stays on screen throughout the journey. Freeze its last
// frame before zooming past the disk, even while the canvas is still visible.
window.addEventListener('flightpause',event=>{
 paused=event.detail
 if(!still)resume()
})
const gl=canvas.getContext('webgl',{antialias:false,alpha:false,failIfMajorPerformanceCaveat:true})
if(!gl)return fallback()
const info=gl.getExtension('WEBGL_debug_renderer_info')
if(info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))return fallback()
canvas.addEventListener('webglcontextlost',fallback)
const program=gl.createProgram()
function shader(type,source){
 const s=gl.createShader(type)
 gl.shaderSource(s,source)
 gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(program,s)
}
shader(gl.VERTEX_SHADER,'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}')
shader(gl.FRAGMENT_SHADER,`
precision highp float;
uniform vec2 size,mouse;
uniform float time;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p){
 return .48*noise(p)+.27*noise(p*2.15)+.15*noise(p*4.6)+.1*noise(p*10.);
}
float stars(vec2 p){
 float h=hash(floor(p));
 float d=length(fract(p)-.5);
 return step(.84,h)*pow(h,24.)*(exp(-d*d*570.)+.12*exp(-d*15.));
}
void main(){
 bool mobile=size.x<=size.y;
 vec2 uv=gl_FragCoord.xy/size;
 float radius=mobile?min(size.x*.235,size.y*.137):min(size.x*.124,size.y*.211);
 vec2 p=(uv-(mobile?vec2(.51,.68):vec2(.748,.51)))*size/radius-mouse*.065;
 float tilt=.26+mouse.x*.045;
 p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
 float b=max(.001,length(p));
 vec2 dir=p/b;
 float inc=.19+mouse.y*.075;
 // Integrate inverse radius along a Schwarzschild light ray in its orbital plane.
 float u=0.,v=1./(2.598076*b);
 float height=inc,light=0.,opacity=0.;
 float cs=1.,sn=0.;
 for(int i=0;i<54;i++){
  float prev=u;
  float acc=1.5*u*u-u;
  u+=.105*v+.0055125*acc;
  v+=.0525*(acc+1.5*u*u-u);
  vec2 rot=mat2(.99449256,.10480717,-.10480717,.99449256)*vec2(cs,sn);
  cs=rot.x;sn=rot.y;
  float h=inc*cs+dir.y*sn;
  if(h*height<=0.){
   float t=height/(height-h);
   float r=1./max(.0001,mix(prev,u,t));
   if(r>2.65 && r<17.){
    float angle=atan(cs,dir.x*sn);
    float phase=angle+time*2.5/pow(r,1.5)+log(r)*3.;
    vec2 arc=vec2(cos(phase),sin(phase));
    float gas=clouds(vec2(r*6.,r*3.)+arc*1.35);
    float filaments=noise(vec2(r*55.,arc.x*4.));
    float fade=smoothstep(2.65,3.3,r)*exp(-.30*(r-3.));
    light+=(1.-opacity)*fade*(.22+2.9*gas*gas+.55*filaments)*(.98-.34*dir.x);
    opacity+=fade*(1.-opacity);
   }
  }
  height=h;
  if(u<0.||u>1.)break;
 }
 float edge=abs(b-1.);
 float halo=exp(-edge*4.)*.35+exp(-edge*19.)*.32;
 float ring=exp(-edge*165.)*1.65;
 vec2 sky=p+dir*.19/max(.15,b-.76);
 float neb=clouds(sky*1.7+clouds(sky*2.));
 float dust=(.12+neb*neb)*exp(-abs(p.y)*1.6)*exp(-abs(p.x)*.32);
 float star=stars(sky*18.)+stars(sky*41.)*.56;
 float outside=smoothstep(.975,1.,b);
 vec3 col=vec3(.024,.014,.047)+outside*(vec3(.22,.064,.48)*(dust+neb*neb*.34)+star*vec3(.87,.75,1.));
 float f=light+halo*outside+ring+dust*.48*outside;
 col+=vec3(.49,.135,1.14)*f+vec3(.22,.24,.14)*f*f;
 col+=vec3(.01,.004,.021)*hash(gl_FragCoord.xy);
 gl_FragColor=vec4(col,1.);
}`)
gl.linkProgram(program)
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program)
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
const pos=gl.getAttribLocation(program,'pos')
gl.enableVertexAttribArray(pos)
gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
const uniform=name=>gl.getUniformLocation(program,name)
const size=uniform('size'),mouse=uniform('mouse'),time=uniform('time')
let x=0,y=0,last=0,elapsed=0,slow=0,needsRender=true
let budget=matchMedia('(pointer:coarse)').matches?460000:980000
function draw(now){
 if(still||!visible||document.hidden)return
 if(!reduced.matches&&!paused)frame=requestAnimationFrame(draw)
 const dt=now-last
 if(last && dt<32)return
 if(last && dt>50)slow++
 else slow=Math.max(0,slow-1)
 if(slow>=6){
  if(budget<=350000)return fallback()
  budget=Math.floor(budget*.55)
  slow=0
  resize()
  return
 }
 if(last)elapsed+=Math.min(dt,60)
 last=now
 x+=(tx-x)*.095
 y+=(ty-y)*.095
 gl.uniform2f(mouse,x,y)
 gl.uniform1f(time,elapsed*.001)
 gl.drawArrays(gl.TRIANGLES,0,3)
 needsRender=false
}
function resume(){
 if(still)return
 cancelAnimationFrame(frame)
 last=0
 if(visible&&!document.hidden&&(!paused||needsRender))frame=requestAnimationFrame(draw)
}
function resize(){
 if(still)return
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(w*h)))
 const width=Math.round(w*scale),height=Math.round(h*scale)
 if(canvas.width!==width||canvas.height!==height){
  needsRender=true
  canvas.width=width
  canvas.height=height
  gl.viewport(0,0,width,height)
  gl.uniform2f(size,width,height)
 }
 resume()
}
new ResizeObserver(resize).observe(canvas)
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 if(visible)resize()
 else resume()
}).observe(canvas)
document.addEventListener('visibilitychange',resume)
reduced.onchange=resume
})()
