/* Look test generator, part 1: noise, textures and distance-field modelling.
   Copied from the approved look test (realistic.html) and cut down to what the bake needs.
   It runs only in tools/bake, never in the game, and stays as dense as the original. */
import * as THREE from 'three';
import { mergeGeometries as merge } from 'three/addons/utils/BufferGeometryUtils.js';
export { merge };
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{sin,cos,abs,min,max,hypot,PI,floor,exp,sqrt}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
let seed=7;export const reseed=n=>{seed=n};export const rnd=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+(b-a)*seed/2147483647};
const H=new Float32Array(4096);for(let i=0;i<4096;i++)H[i]=rnd();
const hs=(x,y,z)=>H[((x*73856093)^(y*19349663)^(z*83492791))&4095];
function n3(x,y,z){const X=floor(x),Y=floor(y),Z=floor(z);let a=x-X,b=y-Y,c=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
  const L=(k)=>mix(mix(hs(X,Y,k),hs(X+1,Y,k),a),mix(hs(X,Y+1,k),hs(X+1,Y+1,k),a),b);return mix(L(Z),L(Z+1),c)}
function tn(u,v,p,s){const x=u*p,y=v*p,X=floor(x),Y=floor(y);let a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);const w=i=>((i%p)+p)%p,h=(i,j)=>hs(w(i),w(j),s);return mix(mix(h(X,Y),h(X+1,Y),a),mix(h(X,Y+1),h(X+1,Y+1),a),b)}
const fbm=(u,v,p,s,o=5)=>{let f=0,a=.5;for(let i=0;i<o;i++){f+=a*tn(u,v,p,s+i);p*=2;a*=.5}return f};
export { hs, n3, fbm };
function surf(N,bump,fn){
  const c=[0,1,2].map(()=>{const k=document.createElement('canvas');k.width=k.height=N;return k}),x=c.map(k=>k.getContext('2d')),d=x.map(k=>k.createImageData(N,N)),h=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const r=fn(i/N,j/N),k=j*N+i,q=k*4;h[k]=r[3];d[0].data.set([r[0]*255,r[1]*255,r[2]*255,255],q);d[2].data.set([255,r[4]*255,255,255],q)}
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const g=(a,b)=>h[((b+N)%N)*N+(a+N)%N];let X=(g(i-1,j)-g(i+1,j))*bump,Y=(g(i,j+1)-g(i,j-1))*bump;const l=1/hypot(X,Y,1);d[1].data.set([(X*l*.5+.5)*255,(Y*l*.5+.5)*255,(l*.5+.5)*255,255],(j*N+i)*4)}
  const t=c.map((k,i)=>{x[i].putImageData(d[i],0,0);const t=new THREE.CanvasTexture(k);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(!i)t.colorSpace=THREE.SRGBColorSpace;return t});
  return{map:t[0],normalMap:t[1],roughnessMap:t[2],metalnessMap:t[2],roughness:1};
}
const TN=1024;
/** The six surfaces of the kitchen. Slow, so only the kitchen asks for them. */
export function surfaces(){
/* dark, slightly rippled non-slip floor tile, freshly mopped */
const stone=surf(TN,4,(u,v)=>{const x=u*4,y=v*4,X=floor(x),Y=floor(y),fx=x-X,fy=y-Y,e=min(fx,1-fx,fy,1-fy),j=ss(.006,.014,e),id=hs(X,Y,3),f=fbm(u,v,8,90,5),q=tn(u*2,v*18,40,95),t=(.15+id*.025+(f-.45)*.07)*mix(.45,1,j),w=ss(.4,.6,fbm(u,v,4,60,4));return[t*.96,t,t*1.06,j*.4+q*.1+f*.12,mix(.75,mix(.42,.16,w)+q*.08,j)]});
const quartz=surf(512,.4,(u,v)=>{const f=fbm(u,v,40,140,3),g=fbm(u,v,4,170,4),t=.8+(f-.45)*.1-(g-.45)*.05;return[t,t*.995,t*.975,.5,.2+f*.1]});
/* clean brushed steel: fine straight grain, faint wipe marks */
const brush=surf(512,.5,(u,v)=>{const g=tn(u*2,v*128,128,201)*.5+tn(u*4,v*256,256,203)*.5,f=fbm(u,v,3,210,4),t=.86+(g-.5)*.09+(f-.47)*.06;return[t,t*1.002,t*1.008,g*.5,.27+(g-.5)*.1+(f-.47)*.16]});
/* riven slate wall tile */
const wall=surf(TN,5,(u,v)=>{const x=u*2,Y=floor(v*4),y=v*4,xx=x+(Y%2)*.5,X=((floor(xx)%2)+2)%2,fx=xx-floor(xx),fy=y-Y,e=min(min(fx,1-fx)*2,min(fy,1-fy)),j=ss(.008,.02,e),id=hs(X,Y,5),f=fbm(u,v,6,70,5),q=tn(u*3,v*26+fbm(u,v,5,33,3)*3,60,75)*.6+tn(u*6,v*50,90,76)*.4,t=(.2+id*.035+(f-.45)*.06+(q-.5)*.035)*mix(.4,1,j);return[t*.96,t,t*1.05,j*.5+q*.32+f*.3,mix(.85,.5+q*.12,j)]});
const wood=surf(512,3,(u,v)=>{
  const p=floor(v*4),fy=v*4-p,id=hs(p,3,8),g=fbm(u,v,4,80+p,3),r=sin((v*4*9+g*7+id*20))*.5+.5,fi=tn(u,v,8,90+p)*.3+tn(u*1,v*16,16,95)*.4,e=ss(0,.05,min(fy,1-fy)),t=(.36+id*.16+r*.16+fi*.22)*mix(.25,1,e);
  return[.78*t,.47*t,.26*t,e*.6+r*.12+fi*.25,.42+r*.2]});
const metalTx=surf(512,1.2,(u,v)=>{const f=fbm(u,v,6,110,5),s=tn(u,v*8,64,120)*.3+tn(u*8,v,64,121)*.2,t=.72+(f-.45)*.5;return[t,t,t,f*.5+s*.35,cl(.2+(f-.4)*.7+s*.2,.12,.8)]});
return{stone,quartz,brush,wall,wood,metalTx}}
const sph=(x,y,z,a,b,c,r)=>hypot(x-a,y-b,z-c)-r;
const ell=(x,y,z,a,b,c,p,q,r)=>{x-=a;y-=b;z-=c;const k=hypot(x/p,y/q,z/r),m=hypot(x/p/p,y/q/q,z/r/r);return m<1e-6?-min(p,q,r):k*(k-1)/m};
const cap=(x,y,z,a,b,r1,r2=r1)=>{const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2],t=cl(((x-a[0])*X+(y-a[1])*Y+(z-a[2])*Z)/(X*X+Y*Y+Z*Z));return hypot(x-a[0]-X*t,y-a[1]-Y*t,z-a[2]-Z*t)-mix(r1,r2,t)};
const rbox=(x,y,z,a,b,c,p,q,r,o)=>{x=abs(x-a)-p+o;y=abs(y-b)-q+o;z=abs(z-c)-r+o;return hypot(max(x,0),max(y,0),max(z,0))+min(max(x,y,z),0)-o};
const sm=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
function net(f,A,B,s,col){
  const n=[0,1,2].map(i=>Math.ceil((B[i]-A[i])/s)+1),[X,Y,Z]=n,v=new Float32Array(X*Y*Z),id=new Int32Array(X*Y*Z).fill(-1),at=(i,j,k)=>i+X*(j+Y*k),P=[],I=[];
  for(let k=0;k<Z;k++)for(let j=0;j<Y;j++)for(let i=0;i<X;i++)v[at(i,j,k)]=f(A[0]+i*s,A[1]+j*s,A[2]+k*s);
  const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],w=new Float32Array(8);
  for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){let c=0;for(let q=0;q<8;q++){w[q]=v[at(i+(q&1),j+(q>>1&1),k+(q>>2))];if(w[q]<0)c++}if(!c||c===8)continue;
    let x=0,y=0,z=0,m=0;for(const[a,b]of E)if((w[a]<0)!==(w[b]<0)){const t=w[a]/(w[a]-w[b]);x+=mix(a&1,b&1,t);y+=mix(a>>1&1,b>>1&1,t);z+=mix(a>>2,b>>2,t);m++}
    id[at(i,j,k)]=P.length/3;P.push(A[0]+(i+x/m)*s,A[1]+(j+y/m)*s,A[2]+(k+z/m)*s)}
  const quad=(a,b,c,d,fl)=>fl?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d);
  for(let k=1;k<Z-1;k++)for(let j=1;j<Y-1;j++)for(let i=1;i<X-1;i++){const o=v[at(i,j,k)]<0;
    if(o!==(v[at(i+1,j,k)]<0))quad(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j,k)],id[at(i,j-1,k)],!o);
    if(o!==(v[at(i,j+1,k)]<0))quad(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k)],id[at(i,j,k-1)],!o);
    if(o!==(v[at(i,j,k+1)]<0))quad(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i,j,k)],id[at(i-1,j,k)],!o)}
  const N=new Float32Array(P.length),C=new Float32Array(P.length),F=new Float32Array(P.length/3),e=s*.6;
  for(let q=0;q<P.length;q+=3){const x=P[q],y=P[q+1],z=P[q+2];let a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e);const l=1/(hypot(a,b,c)||1);N[q]=a*=l;N[q+1]=b*=l;N[q+2]=c*=l;
    const r=col?col(x,y,z,a,b,c):[1,1,1,0];C[q]=r[0];C[q+1]=r[1];C[q+2]=r[2];F[q/3]=r[3]||0}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('aFur',new THREE.BufferAttribute(F,1));g.setIndex(I);return g;
}
export { sph, ell, cap, rbox, sm, net };

/* Materials only carry numbers here. pack.js turns them into vertex data and src/view/surface.ts draws them. */
export const M=o=>new THREE.MeshPhysicalMaterial(o);
export function detail(o,scale,amp,weave=0){const m=M({vertexColors:true,...o});m.userData.grain=[scale,amp,weave];return m}
export function furry(g,o){const G=new THREE.Group(),b=new THREE.Mesh(g,detail({roughness:o.rough??.6},o.pore||240,.25));b.userData.fur={comb:o.comb||[0,-.6,-.6],dens:o.dens||260};G.add(b);return G}
/** Fewer sides than the look test: at game distance a tube is a few pixels wide. */
export const tube=(c,seg,r,sides)=>new THREE.TubeGeometry(c,max(3,Math.ceil(seg*.4)),r,min(sides,5));
export const rb=(w,h,d,r=.015)=>{const s=new THREE.Shape(),x=w/2-r,y=h/2-r;s.absarc(x,y,r,0,PI/2);s.absarc(-x,y,r,PI/2,PI);s.absarc(-x,-y,r,PI,PI*1.5);s.absarc(x,-y,r,PI*1.5,PI*2);const g=new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelThickness:r,bevelSize:r*.6,bevelSegments:1,curveSegments:2});g.translate(0,0,-(d-2*r)/2);return g};
export const bx=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
export const add=(g,m,x,y,z,p)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
export const lat=(p,m,x,y,z,g,n=32)=>add(new THREE.LatheGeometry(p.map(a=>new THREE.Vector2(...a)),n),m,x,y,z,g);
export const rod=(r,l,m,x,y,z,ax,g)=>{const o=add(new THREE.CylinderGeometry(r,r,l,8),m,x,y,z,g);if(ax==='x')o.rotation.z=PI/2;if(ax==='z')o.rotation.x=PI/2;return o};
export const grp=(x,y,z,q,p)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=q;p.add(g);return g};
