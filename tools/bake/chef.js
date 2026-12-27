/* Look test generator, part 2: the head chef, his hat and the rat inside it.
   Copied from the approved look test (realistic.html), with fewer sides and hairs.
   It runs only in tools/bake, never in the game, and stays as dense as the original. */
import * as THREE from 'three';
import { V, sin, cos, abs, min, max, hypot, PI, floor, exp, sqrt, cl, mix, ss, rnd, hs, n3, sph, ell, cap, rbox, sm, net, M, detail, furry, tube, rb, rod, merge, add as put } from './shapes.js';
const add=(g,m,x=0,y=0,z=0,p)=>put(g,m,x,y,z,p);
export const SK=[.68,.36,.23];
export const STEEL=M({color:0xc4c9ce,metalness:.88,roughness:.3}),GLINT=M({color:0xffffff,roughness:.1,emissive:0xffffff});
const fold=(x,y,z,a=.006)=>(n3(x*9,y*16+n3(x*5,y*5,z*5)*3,z*9)-.5)*a*2.4;
const grime=(x,y,z,b)=>{const g=ss(.35,.9,n3(x*7+4,y*7,z*7)*.65+n3(x*23,y*23,z*23)*.35)*b*.16,s=ss(.8,.95,n3(x*24,y*24,z*24+5))*b*.06;return[mix(.74,.45,g*.6)*mix(1,.55,s),mix(.725,.33,g*.6)*mix(1,.28,s),mix(.69,.2,g*.6)*mix(1,.2,s),0]};
export const handG=s=>net((x,y,z)=>{x*=s;let d=ell(x,y,z,0,-.045,0,.02,.045,.036);for(let i=0;i<4;i++){const Z=-.027+i*.018;d=sm(d,min(cap(x,y,z,[0,-.075,Z],[-.006,-.112+abs(i-1.6)*.005,Z*1.05],.0095,.009),cap(x,y,z,[-.006,-.112+abs(i-1.6)*.005,Z*1.05],[-.024,-.138+abs(i-1.6)*.006,Z*1.05],.009,.0078)),.007)}return sm(d,cap(x,y,z,[-.004,-.03,.03],[-.022,-.076,.056],.0125,.0095),.014)},[-.06,-.16,-.06],[.06,.02,.08],.0042,(x,y)=>{const r=ss(-.1,-.14,y);return[SK[0]*(1+.12*r),SK[1]*(1-.12*r),SK[2]*(1-.12*r),0]});
export function chef(){
const chef=new THREE.Group(),hip=new THREE.Group(),bod=new THREE.Group();hip.position.y=.9;bod.position.y=-.9;chef.add(hip);hip.add(bod);
const CLOTH=detail({roughness:.88,sheen:.7,sheenColor:new THREE.Color(.5,.45,.4),sheenRoughness:.6},34,.42,1500),SKIN=detail({roughness:.48,sheen:.5,sheenColor:new THREE.Color(.7,.2,.12),sheenRoughness:.45,clearcoat:.12,clearcoatRoughness:.5},420,.22);
const tor=(x,y,z)=>{let d=ell(x,y,z,0,1.23,0,.15,.25,.115);d=sm(d,ell(x,y,z,0,1.0,.015,.142,.21,.125),.08);d=sm(d,cap(x,y,z,[-.112,1.368,-.01],[.112,1.368,-.01],.06),.08);d=sm(d,ell(x,y,z,0,.83,.01,.148,.13,.125),.06);return d+fold(x,y,z)};
/* double-breasted front: the left panel overlaps the right */
const jac=(x,y,z)=>tor(x,y,z)-(z>0?.0042*ss(.069,.064,x-(y>1.3?(y-1.3)*-.25:0))*ss(1.43,1.41,y):0);
const front=(x,y)=>{let z=.02;while(jac(x,y,z)<0&&z<.3)z+=.001;return z};
const cm=(g,m,x=0,y=0,z=0,p=bod)=>add(g,m,x,y,z,p);
cm(net((x,y,z)=>max(sm(jac(x,y,z),max(abs(hypot(x,(z+.012)*1.05)-.062)-.01,abs(y-1.462)-.036),.018),.72-y),[-.27,.7,-.2],[.27,1.52,.25],.0095,(x,y,z)=>{const c=grime(x,y,z,z>0?1:.5),s=0;if(y<.945)return[.02,.02,.024,0];return[c[0]*(1-s*.5),c[1]*(1-s*.5),c[2]*(1-s*.5),0]}),CLOTH);
const PIPE=M({color:0x0b0b0d,roughness:.4,envMapIntensity:.7}),GOLD=M({color:0xe9c56c,metalness:1,roughness:.28,emissive:0x2a1c08});
/* ten black silk-knot buttons with a gold thread ring */
for(const sx of[-1,1])for(let i=0;i<5;i++){const y=1.362-i*.073,x=sx*(.047-i*.0015),z=front(x,y);const b=cm(new THREE.SphereGeometry(.0105,20,14),PIPE,x,y,z+.0015);b.scale.z=.62;cm(new THREE.TorusGeometry(.0098,.0011,6,24),GOLD,x,y,z+.0028)}
/* piping down the overlap, round the collar */
{const p=[];for(let i=0;i<=30;i++){const y=1.405-i*.0142,x=.0665-(y>1.3?(y-1.3)*.25:0);p.push(V(x,y,front(x-.003,y)+.0002))}cm(tube(new THREE.CatmullRomCurve3(p),90,.0021,8),PIPE);const c=cm(new THREE.TorusGeometry(.0655,.0034,8,64),PIPE,0,1.497,-.012);c.rotation.x=PI/2;c.scale.y=.95}
/* embroidered chest */
{const c=document.createElement('canvas');c.width=512;c.height=320;const x=c.getContext('2d');x.textAlign='center';x.fillStyle='#b98a2c';for(let k=0;k<5;k++){x.beginPath();for(let i=0;i<10;i++){const a=i*PI/5-PI/2,q=i%2?11:27;x.lineTo(256+(k-2)*70+cos(a)*q,52+sin(a)*q)}x.fill()}x.fillStyle='#14161a';x.font='italic 700 92px Georgia,serif';x.fillText('Head Chef',256,168);x.fillStyle='#b98a2c';x.fillRect(90,196,332,5);x.fillStyle='#14161a';x.font='700 46px Georgia,serif';x.fillText('ROTTEN DINER',256,256);x.globalCompositeOperation='destination-out';x.fillStyle='rgba(0,0,0,.12)';for(let i=-320;i<512;i+=5){x.save();x.translate(i,0);x.rotate(-.6);x.fillRect(0,0,1.6,900);x.restore()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const g=new THREE.PlaneGeometry(.076,.048,16,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i)+.109,Y=p.getY(i)+1.285;p.setXYZ(i,X,Y,front(X,Y)+.0012)}g.computeVertexNormals();const m=cm(g,M({map:t,transparent:true,roughness:.5,polygonOffset:true,polygonOffsetFactor:-2}));m.castShadow=false}
/* waist apron: folded band, long wrap, tied in front */
const apron=new THREE.Group();apron.position.set(0,.985,0);bod.add(apron);const am=(g,m,x=0,y=0,z=0)=>add(g,m,x,y-.985,z,apron);
const APR=detail({roughness:.8,envMapIntensity:.6,sheen:.15,sheenColor:new THREE.Color(.22,.24,.28)},40,.3,1300);
{const P=[],C=[],I=[],A=90,B=24;for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const q=i/A,t=j/B,a=(q-.5)*4.9,y=.98-t*.6,k=ss(0,1,t),e=ss(0,.03,min(q,1-q)),fo=k*(.0075*sin(a*7+1)+.005*sin(a*13+t*2)+.006*(n3(a*3+9,t*3,4)-.5)),X=sin(a)*(.161+.024*k+fo),Z=.008+cos(a)*(.143+.03*k+fo);P.push(X,y,Z);const h=(ss(.012,.006,abs(t-.965))+ss(.008,.004,abs(q-.985))+ss(.008,.004,abs(q-.015)))*.03,g=.85+.3*n3(a*2,y*12,3);C.push(.02*g+h,.022*g+h,.027*g+h);if(i<A&&j<B){const n=j*(A+1)+i,m=n+A+1;I.push(n,m,n+1,m,m+1,n+1)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();const m=detail({roughness:.8,envMapIntensity:.6,sheen:.15,sheenColor:new THREE.Color(.2,.22,.26),side:2},40,.3,1300);m.customProgramCacheKey=()=>'apron';am(g,m)}
am(net((x,y,z)=>{const d=hypot(x/.16,(z-.01)/.14)*.155-.155;return rbox(d,y,0,0,.962,0,.0062,.03,1,.004)+(n3(x*14,y*30,z*14)-.5)*.0035},[-.2,.91,-.19],[.2,1.02,.19],.0066,()=>[.03,.033,.04,0]),APR);
{const z=.158,T=(p,q)=>am(tube(new THREE.CatmullRomCurve3(p.map(v=>V(...v))),30,q,8),APR);const b=am(new THREE.TorusGeometry(1,.028,8,90),APR,0,.968,.006);b.rotation.x=PI/2;b.scale.set(.168,.15,.16);am(new THREE.SphereGeometry(.013,18,12),APR,.02,.968,z+.006);
 for(const s of[-1,1]){T([[.02,.968,z+.004],[.02+s*.028,.985,z+.012],[.02+s*.052,.972,z+.004],[.02+s*.034,.955,z+.01],[.02,.966,z+.008]],.0042);T([[.02,.966,z+.006],[.02+s*.012,.93,z+.012],[.02+s*.022,.88,z+.008],[.02+s*(.02+.006),.83-s*.015,z+.012]],.0044)}}
/* side towel over the apron string */
am(net((x,y,z)=>{const w=sin(z*120+y*8)*.0025+(n3(3,y*14,z*14)-.5)*.008;return min(rbox(x-w,y,z,-.183,.85,.03,.0042,.14,.036,.004),rbox(x-w,y,z,-.193,.885,.034,.0042,.105,.034,.004))},[-.215,.69,-.02],[-.165,1.01,.085],.0052,(x,y)=>{const t=y<.79&&x>-.19||y<.82?ss(.006,.003,abs(((y*40)%1+1)%1-.5)/40)*(y<.835?1:0):0;return[mix(.84,.03,t),mix(.82,.3,t),mix(.77,.32,t),0]}),detail({roughness:.95,sheen:.8,sheenColor:new THREE.Color(.5,.5,.5)},90,.5,900));
const TR=detail({roughness:.9,sheen:.12,envMapIntensity:.6},30,.45,1100),SHOE=M({color:0x14100e,roughness:.3,clearcoat:.6,clearcoatRoughness:.3});
const legs=[-1,1].map(s=>{const h=new THREE.Group();h.position.set(s*.072,.83,0);chef.add(h);const D=()=>[.02,.02,.024,0];cm(net((x,y,z)=>cap(x,y,z,[0,.02,0],[0,-.4,.005],.082,.06)+fold(x+s,y,z,.007),[-.13,-.5,-.13],[.13,.14,.13],.0105,D),TR,0,0,0,h);
  const k=new THREE.Group();k.position.y=-.39;h.add(k);cm(net((x,y,z)=>cap(x,y,z,[0,0,0],[0,-.36,-.005],.072,.066)+fold(x-s,y*1.4,z,.011),[-.11,-.45,-.11],[.11,.09,.11],.0095,D),TR,0,0,0,k);
  cm(net((x,y,z)=>max(sm(ell(x,y,z,0,-.395,.0,.05,.045,.07),ell(x,y,z,0,-.405,.09,.052,.034,.09),.03),-.437-y),[-.07,-.45,-.1],[.07,-.33,.2],.007),SHOE,0,0,0,k);return{h,k}});
const CLOTH2=M({color:0xded8cc,roughness:.85,sheen:.6});
const arms=[-1,1].map(s=>{const u=new THREE.Group();u.position.set(s*.162,1.368,-.01);bod.add(u);const W=(x,y,z)=>grime(x+s,y,z,.5);cm(net((x,y,z)=>cap(x,y,z,[0,0,0],[0,-.27,0],.056,.045)+fold(x+s*3,y*1.3,z,.008),[-.1,-.36,-.1],[.1,.1,.1],.0085,W),CLOTH,0,0,0,u);
  const f=new THREE.Group();f.position.y=-.27;u.add(f);cm(net((x,y,z)=>sm(cap(x,y,z,[0,0,0],[0,-.2,0],.047,.041)+fold(x-s*2,y*1.6,z,.009),max(hypot(x,z)-.052,abs(y+.215)-.02),.01),[-.08,-.26,-.08],[.08,.08,.08],.0075,W),CLOTH,0,0,0,f);for(const y of[-.197,-.234]){const c=cm(new THREE.TorusGeometry(.0525,.0024,8,48),PIPE,0,y,0,f);c.rotation.x=PI/2}
  if(s>0){const g=new THREE.Group();g.position.set(.051,-.115,.012);g.rotation.set(0,PI/2-.2,0);u.add(g);add(rb(.04,.06,.006,.003),CLOTH2,0,-.012,0,g);add(rb(.042,.004,.008,.002),PIPE,0,.018,0,g);rod(.0036,.075,PIPE,-.009,.012,.003,'',g);rod(.0037,.012,GOLD,-.009,.05,.003,'',g);rod(.0032,.07,STEEL,.008,.01,.003,'',g);add(new THREE.CylinderGeometry(.0095,.0095,.005,24),STEEL,.008,.049,.003,g).rotation.x=PI/2}
  const h=cm(handG(s),SKIN,0,-.225,0,f);return{u,f,h,s}});
/* head: a lanky young cook, big eyes, big nose, big grin, curls escaping from the hat */
const head=new THREE.Group();head.position.set(0,1.497,0);bod.add(head);
const lipY=X=>.0515+X*X*8.5;
const hb=(x,y,z)=>{const X=abs(x);let d=ell(x,y,z,0,.165,-.012,.083,.1,.094);d=sm(d,ell(x,y,z,0,.07,.014,.057,.062,.068),.07);d=sm(d,ell(X,y,z,.044,.093,.054,.027,.024,.026),.035);d=sm(d,ell(x,y,z,0,.014,.056,.021,.016,.019),.03);
  d=sm(d,cap(x,y,z,[0,-.12,-.022],[0,.05,-.014],.041,.038),.025);d=sm(d,ell(X,y,z,.034,.177,.066,.026,.009,.014),.022);return sm(d,ell(X,y,z,.034,.119,.07,.02,.007,.012),.014)};
const hd=(x,y,z)=>{const X=abs(x);let d=hb(x,y,z);
  d=sm(d,cap(x,y,z,[0,.142,.08],[0,.094,.121],.0095,.0205),.016);d=sm(d,sph(X,y,z,.017,.09,.107,.0105),.01);
  d=sm(d,max(ell(X,y,z,.096,.118,-.016,.012,.04,.027),-ell(X,y,z,.108,.122,-.006,.009,.028,.017)),.012);d=sm(d,sph(X,y,z,.09,.084,-.008,.0105),.012);
  d=max(d,-sph(X,y,z,.034,.147,.0725,.0268));
  const L=lipY(X),mo=max(hypot(x/.037,(y-.056)/.0265)*.0265-.0265,y-L,.045-z);d=sm(d,max(abs(max(hypot(x/.037,(y-.056)/.0265)*.0265-.0265,y-L))-.0022,hb(x,y,z)-.0024),.005);d=max(d,-mo);
  return max(d,-sph(X,y,z,.0095,.078,.117,.0042))};
const HAIR=[.105,.034,.014];
const headM=net(hd,[-.13,-.14,-.13],[.13,.275,.155],.0038,(x,y,z)=>{const X=abs(x),L=lipY(X),me=hypot(x/.037,(y-.056)/.0265)*.0265-.0265,q=max(me,y-L),front=z>.04&&y<.08,inn=front&&q<-.0008&&hb(x,y,z)<-.0028,lip=front&&!inn?ss(.0052,.0015,q)*ss(-.012,-.001,hb(x,y,z)):0;
  const ch=ss(.034,.006,hypot(X-.052,y-.098,(z-.06)*.7)),ns=ss(.03,.012,hypot(x,y-.094,z-.124)),er=ss(.088,.1,X)*.7,red=max(ch,ns*.8,er),fr=ss(.62,.72,n3(x*190,y*190,z*190))*ss(.055,.02,abs(y-.105))*ss(.03,.06,z)*.5;
  let c=[SK[0]*(1+.1*red),SK[1]*(1-.36*red),SK[2]*(1-.34*red)];c=c.map((v,i)=>mix(v,[.33,.12,.05][i],fr));c=c.map((v,i)=>mix(v,[.55,.17,.13][i],lip*.8));if(inn)c=[.1,.012,.012];
  const sc=max(ss(.012,-.02,z)*ss(.075,.095,y),ss(.2,.215,y+z*.06))*ss(.092,.085,X-(y>.16?.02:0));if(sc>.5)c=HAIR;return[...c,sc>.5?.008:0]});
head.add(furry(headM,{shells:12,dens:330,comb:[0,-.6,-.2],clump:.9,rough:.44,pore:420}));
/* teeth with a gap, and a tongue */
add(net((x,y,z)=>{const X=abs(x),L=lipY(X),h=hb(x,y,z);return max(h+.0032,-(h+.0095),y-L-.002,L-.0105+X*.06-y,X-.031,.0011-X,.0006-abs(((X/.0098+.5)%1)-.5)*.0098-(X<.005?1:0))},[-.036,.03,.03],[.036,.07,.11],.0016,()=>[.86,.82,.71,0]),(()=>{const m=detail({roughness:.16,clearcoat:.9,clearcoatRoughness:.08,emissive:0x1a1610},200,.05);return m})(),0,0,0,head);
add(net((x,y,z)=>ell(x,y,z,0,.0325,.058,.02,.0075,.02)+ss(.004,0,abs(x))*.0012,[-.026,.02,.03],[.026,.045,.085],.0028,()=>[.62,.17,.15,0]),detail({roughness:.25,clearcoat:.8},260,.3),0,0,0,head);
/* eyes that look around and blink */
const cEyes=[],cLids=[];for(const s of[-1,1]){const g=new THREE.Group();g.position.set(s*.034,.147,.0725);head.add(g);cEyes.push(g);const e=(r,c,t,ro)=>{const m=add(new THREE.SphereGeometry(r,36,24,0,PI*2,0,t),M({color:c,roughness:ro,clearcoat:1,clearcoatRoughness:.03}),0,0,0,g);if(t<3)m.rotation.x=PI/2;m.castShadow=false;return m};
  e(.0258,0xeee6dc,PI,.12);e(.026,0x1c0d05,.47,.1);e(.0262,0x7a4a1c,.41,.1);e(.0264,0x020101,.21,.05);const h=add(new THREE.SphereGeometry(.0026,10,8),GLINT,.0065,.0085,.0246,g);h.castShadow=false;
  const l=add(new THREE.SphereGeometry(.0275,32,16,0,PI*2,0,PI/2),detail({roughness:.5},420,.2),s*.034,.147,.0722,head);l.material.vertexColors=false;l.material.side=2;l.material.color.setRGB(SK[0]*.92,SK[1]*.78,SK[2]*.75);cLids.push(l)}
const brow=furry(net((x,y,z)=>{const X=abs(x);return min(cap(X,y,z,[.014,.196,.083],[.036,.199,.079],.0032,.0036),cap(X,y,z,[.036,.199,.079],[.06,.184,.063],.0036,.0018))},[-.075,.165,.045],[.075,.21,.105],.0028,()=>[...HAIR,.0045]),{shells:16,dens:420,comb:[0,.25,.1],clump:.7});head.add(brow);
/* curls: small springs of hair rooted on the scalp */
{const gs=[],n=V(),u=V(),w=V(),ax=V(),p=V();let tries=0,made=0;while(made<120&&tries++<6000){const a=rnd(-PI,PI),y=rnd(.085,.262),rr=sqrt(max(.02,1-((y-.165)/.1)**2));let X=sin(a),Z=cos(a),R=.03;while(R<.14&&hb(X*R,y,Z*R)<0)R+=.0015;const x=X*R,z=Z*R;
    if(z>.012?y<.207-max(0,.0)+abs(x)*-.12:y<.088+max(0,z+.05)*.35)continue;if(abs(x)>.07&&y<.165&&z>-.045)continue;if(y>.232&&rnd()<.65)continue;
    n.set(x/.007,(y-.165)/.01,(z+.012)/.0088).normalize();ax.set(rnd(-1,1),rnd(-1.5,.1),rnd(-1,1));ax.addScaledVector(n,-ax.dot(n)+rnd(.0,.35)).normalize();u.crossVectors(ax,n).normalize();w.crossVectors(ax,u);
    const L=rnd(.02,.036),r=rnd(.0065,.0105)*(y>.225?.7:1),tw=rnd(1.4,2.3)*(rnd()<.5?-1:1),ph=rnd(0,6);p.set(x,y,z).addScaledVector(n,y>.225?.004:.0085);
    for(let k=0;k<1;k++){const ox=rnd(-.0022,.0022),oy=rnd(-.0022,.0022),op=rnd(-.22,.22),pts=[];for(let i=0;i<=16;i++){const t=i/16,q=ph+op+t*tw*PI*2,rk=r*(1-.35*t);pts.push(V().copy(p).addScaledVector(ax,(t-.4)*L+oy).addScaledVector(u,cos(q)*rk+ox).addScaledVector(w,sin(q)*rk+oy))}gs.push(tube(new THREE.CatmullRomCurve3(pts),20,.0030,3))}made++}
  const c=add(merge(gs),M({color:new THREE.Color(.17,.055,.022),roughness:.36,sheen:.8,sheenColor:new THREE.Color(.6,.28,.12),sheenRoughness:.4}),0,0,0,head);c.receiveShadow=true}
/* teal neckerchief */
add(net((x,y,z)=>{const a=Math.atan2(x,z);let d=hypot(hypot(x,z+.015)-.051-sin(a*7+y*60)*.0015,(y-z*.12+.012)*.62)-.0105;d=sm(d,ell(x,y,z,0,-.027,.048,.014,.013,.012),.01);for(const s of[-1,1]){const t=cl(-(y+.03)/.06);d=sm(d,max(cap(x,y,z,[s*.004,-.032,.052],[s*.014,-.05,.066],.006,.011)-.001,abs(z-.055-t*.026-sin(x*90)*.002)-.0042),.006)}return d},[-.08,-.11,-.085],[.08,.03,.11],.0042,(x,y,z)=>{const g=.7+.5*n3(x*30,y*30,z*30);return[.03*g,.24*g,.25*g,0]}),detail({roughness:.75,sheen:.8,sheenColor:new THREE.Color(.1,.45,.45)},90,.4,900),0,1.478,0,bod).scale.setScalar(1.5);
/* the tall hat: a pleated cloth tube with a torn hole for the rat's face */
const HB=.09,HY=.372,HAT=detail({roughness:.86,side:2},30,.36,1500);HAT.name='hat';const hat=new THREE.Group();head.add(hat);
{const NU=160,NV=44,P=[],N=[],C=[],I=[],pr=[[.099,.128],[.1015,.131],[.102,.2],[.1,.206],[.104,.214],[.108,.3],[.1125,.42],[.117,.53],[.1185,.575],[.115,.588],[.1,.592],[.05,.588],[0,.586]],
  cr=new THREE.CatmullRomCurve3(pr.map(p=>V(p[0],p[1],0)),false,'catmullrom',.35),pts=cr.getPoints(NV),
  at=(u,v,o)=>{const p=pts[cl(v,0,NV)],a=u/NU*PI*2,y=p.y,pk=ss(.206,.222,y)*(1-ss(.586,.592,y)*.6);const x=sin(a),z=cos(a),fr=(a*20/PI/2+40)%1,pl=ss(0,.14,fr)*(1-fr*.55);let R=p.x*(1+pk*(.042*pl-.02)+pk*.02*(n3(x*3+5,y*9,z*3+5)-.5));const lean=ss(.3,.6,y);return o.set(x*R+lean*lean*.012,y+ss(.55,.6,y)*(n3(x*3+2,2,z*3)-.5)*.008,z*R*1.02-.004-lean*lean*.012)};
  const p=V(),q=V(),w=V(),e=V(),d=V();for(let j=0;j<=NV;j++)for(let i=0;i<=NU;i++){at(i,j,p);at(i+1,j,q);at(i-1,j,w);at(i,min(NV,j+1),e);at(i,max(0,j-1),d);q.sub(w);e.sub(d);q.cross(e);if(q.lengthSq()<1e-14)q.set(0,1,0);q.normalize();P.push(p.x,p.y,p.z);N.push(q.x,q.y,q.z);const c=grime(p.x*1.6+3,p.y*.8,p.z*1.6,.35);C.push(c[0],c[1],c[2]);if(i<NU&&j<NV){const k=j*(NU+1)+i,l=k+NU+1;I.push(k,k+1,l,k+1,l+1,l)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);add(g,HAT,0,0,0,hat);
  
  /* clumsy stitches round the hole */
  const th=[];for(let i=0;i<15;i++){const a=i/15*PI*2+.2,X=.003+cos(a)*.071,Y=HY+sin(a)*.065,X2=X+cos(a+.5)*.012,Y2=Y+sin(a+.5)*.012,Z=x=>sqrt(max(0,.0138-x*x))*1.02;th.push(tube(new THREE.LineCurve3(V(X,Y,Z(X)),V(X2,Y2,Z(X2))),2,.0012,5))}add(merge(th),M({color:0x8a2a1a,roughness:.7}),0,0,0,hat)}

/* the rat */
const RS=.305,rat=new THREE.Group();rat.position.set(0,.262,.03);rat.scale.setScalar(RS);head.add(rat);
const GI=[.5,.2,.06],CR=[.72,.52,.32],PK=[.6,.27,.21];
const furC=(x,y,z,belly,len)=>{const n=n3(x*13,y*13,z*13),b=belly;return[mix(GI[0]*(.68+.6*n),CR[0],b),mix(GI[1]*(.62+.65*n),CR[1],b),mix(GI[2]*(.6+.6*n),CR[2],b),len*(.8+.4*n3(x*8,y*8+4,z*8))]};
const rb2=furry(net((x,y,z)=>{const X=abs(x);let d=ell(x,y,z,0,.24,-.02,.175,.225,.18);d=sm(d,ell(x,y,z,0,.45,.0,.118,.16,.112),.12);d=sm(d,ell(X,y,z,.13,.12,.05,.085,.11,.125),.05);d=sm(d,ell(X,y,z,.1,.47,.03,.05,.055,.05),.05);d=sm(d,cap(X,y,z,[.15,.03,.11],[.15,.015,.165],.036,.028),.03);for(let i=0;i<4;i++)d=sm(d,cap(X,y,z,[.127+i*.014,.012,.165],[.12+i*.019,.004,.212-abs(i-1.4)*.01],.0115,.008),.01);return d},[-.3,-.05,-.26],[.3,.68,.36],.0125,(x,y,z,a,b,c)=>{const ft=ss(.13,.17,z)*ss(.075,.045,y);if(ft>.4)return[...PK,0];return furC(x,y,z,ss(.03,.13,z)*ss(.13,.06,abs(x))*ss(.04,.1,y),.062*(1-ft))}),{shells:34,dens:88,comb:[0,-.95,-.35],pore:90});rat.add(rb2);
const rh=new THREE.Group();rh.position.set(0,.6,.02);rat.add(rh);
const ear=(X,y,z)=>{const x=X-.118,Y=y-.165,Z=z+.028,q=x*.45-Z*.9,p=x*.9+Z*.45;return[ell(p,Y,q,0,0,0,.078,.09,.0155),ell(p,Y,q,0,.004,-.021,.062,.074,.022)]};
const rhs=(x,y,z)=>{const X=abs(x);let d=ell(x,y,z,0,.055,-.005,.112,.106,.128);d=sm(d,cap(x,y,z,[0,.03,.07],[0,-.004,.232],.078,.026),.06);d=sm(d,ell(X,y,z,.062,.004,.085,.05,.045,.055),.045);d=sm(d,ell(X,y,z,.06,.093,.1,.035,.02,.03),.025);const e=ear(X,y,z);let o=max(e[0],-e[1]);if(x>0)o=max(o,-sph(x,y,z,.178,.212,-.01,.027));d=sm(d,o,.02);return max(d,-sph(X,y,z,.071,.064,.123,.0235))};
const rhf=furry(net(rhs,[-.24,-.09,-.17],[.24,.29,.29],.0088,(x,y,z)=>{const X=abs(x),e=ear(X,y,z),er=e[0]<.012&&y>.115?1:0;if(er){const inn=e[1]<.012;return inn?[.62,.25,.18,.004]:[.4,.17,.08,.013]}const n=ss(.2,.232,z);const ey=hypot(X-.071,y-.064,z-.123)<.029;if(ey)return[.1,.045,.03,0];return[...furC(x,y,z,max(ss(.025,-.03,y),.5*ss(.12,.2,z)),1).slice(0,3),mix(.04,.012,ss(.03,.2,z))*(1-n)]}),{shells:32,dens:112,comb:[0,-.25,-1.05],pore:120});rh.add(rhf);
const EYE=M({color:0x120502,roughness:.03,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:3.2});const lids=[];
[-1,1].forEach(s=>{add(new THREE.SphereGeometry(.0265,28,20),EYE,s*.071,.064,.12,rh);const gl=add(new THREE.SphereGeometry(.0048,10,8),GLINT,s*.071+.009,.077,.1435,rh);gl.castShadow=false;
  const l=add(new THREE.SphereGeometry(.0285,24,14,0,PI*2,0,PI/2),detail({roughness:.7},120,.3),s*.071,.064,.12,rh);l.material.vertexColors=false;l.material.color.set(0x5a2a12);l.rotation.set(-.15,0,s*-.22);lids.push(l)});
add(net((x,y,z)=>{const X=abs(x);return max(sm(ell(x,y,z,0,0,0,.02,.015,.013),sph(X,y,z,.01,-.002,.0,.01),.008),-sph(X,y,z,.011,-.003,.012,.0042))},[-.03,-.025,-.022],[.03,.025,.025],.0026,()=>[.62,.2,.17,0]),detail({roughness:.16,clearcoat:1,clearcoatRoughness:.1},300,.2),0,.006,.256,rh);
[-1,1].forEach(s=>{const t=add(rb(.0125,.036,.006,.0025),M({color:0xe8c98a,roughness:.22,clearcoat:1}),s*.0068,-.041,.225,rh);t.rotation.x=.2});
{const w=[];for(const s of[-1,1])for(let i=0;i<9;i++){const a=-.45+i*.12,c=new THREE.QuadraticBezierCurve3(V(s*.024,-.002+(i%3)*.009,.215-(i%4)*.012),V(s*.12,.02+a*.09,.225),V(s*(.21+.03*(i%3)),-.03+a*.2,.16+(i%3)*.02));const g=tube(c,10,.0016,3);w.push(g)}const m=add(merge(w),M({color:0xf0dcc0,roughness:.35}),0,0,0,rh);m.castShadow=false}
/* mustard neckerchief */
const KER=detail({roughness:.78,sheen:.9,sheenColor:new THREE.Color(.6,.4,.12),sheenRoughness:.5},60,.45,420);
add(net((x,y,z)=>{const a=Math.atan2(x,z),r=hypot(x,z),Y=y+z*.18;let d=hypot(r-.118-(n3(x*22,y*30,z*22)-.5)*.014,(Y+.0)*.62)-.024-sin(a*9+Y*90)*.0035;d=sm(d,ell(x,y,z,.028,-.035,.142,.025,.024,.02),.014);const t=(p,q,w)=>{const u=cl(-(y+.04)/.12);return max(cap(x,y,z,p,q,.012,.013+w)-.002,abs(z-.15-.02*u-sin(x*60)*.004)-.006)};return sm(d,min(t([.03,-.045,.15],[.07,-.135,.165],.012),t([.02,-.045,.15],[.0,-.12,.165],.01)),.008)},[-.17,-.17,-.17],[.17,.07,.21],.0068,(x,y,z)=>{const g=n3(x*14,y*14,z*14),dt=ss(.0135,.0105,hypot(((x*22%1)+1)%1-.5,((y*22%1)+1)%1-.5)/22);return[mix(.68*(.7+.5*g),.75,dt),mix(.34*(.7+.5*g),.66,dt),mix(.045,.5,dt),0]}),KER,0,.555,.0,rat);
/* tail */
const tailG=new THREE.Group();tailG.position.set(0,.09,-.14);tailG.scale.setScalar(.6);rat.add(tailG);
{const c=new THREE.CatmullRomCurve3([V(0,.02,.05),V(.02,-.02,-.1),V(.1,-.07,-.24),V(.26,-.05,-.3),V(.37,.05,-.24),V(.4,.16,-.12),V(.36,.23,-.05)]),g=tube(c,40,.027,8);const p=g.attributes.position,q=V(),o=V();for(let i=0;i<=16;i++){c.getPointAt(i/16,o);const k=(1-.82*i/16)*(1+.05*(i%2));for(let j=0;j<=5;j++){const n=i*6+j;q.fromBufferAttribute(p,n).sub(o).multiplyScalar(k).add(o);p.setXYZ(n,q.x,q.y,q.z)}}g.computeVertexNormals();const m=detail({roughness:.5,sheen:.6,sheenColor:new THREE.Color(.7,.25,.2)},160,.3);m.vertexColors=false;m.color.setRGB(...PK);add(g,m,0,0,0,tailG)}
/* rat arms and the tufts of hair they hold */
const armG=net((x,y,z)=>cap(x,y,z,[0,-.5,0],[0,.42,0],.17,.11),[-.24,-.75,-.24],[.24,.62,.24],.045,(x,y,z)=>{const c=furC(x*.4,y*.4,z*.4,.15,.16);c[3]*=ss(.5,.25,y);return c});
const pawG=net((x,y,z)=>{let d=ell(x,y,z,0,0,0,.028,.022,.03);for(let i=0;i<4;i++)d=sm(d,min(cap(x,y,z,[-.02+i*.0135,.004,.022],[-.022+i*.015,.006,.043],.0075,.0068),cap(x,y,z,[-.022+i*.015,.006,.043],[-.02+i*.013,-.018,.046],.0068,.005)),.006);return d},[-.05,-.04,-.05],[.05,.04,.065],.0046,()=>[...PK,0]);
const tuft=(()=>{const a=[];for(let i=0;i<9;i++){const t=i*2.4,r=.3*sqrt(i/9)*.05,pts=[];for(let k=0;k<=6;k++){const y=-.5+k/6*1.12,s=1-.45*abs(k/6-.1)+(k>5?.7:0);pts.push(V(cos(t+k*.5)*r*s+sin(k*1.3+i)*.0012,y,sin(t+k*.5)*r*s))}a.push(tube(new THREE.CatmullRomCurve3(pts),12,.0022,3))}return merge(a)})();
const HM=M({color:new THREE.Color(...HAIR),roughness:.38,sheen:.6,sheenColor:new THREE.Color(.5,.3,.15)});
const side=[-1,1].map(s=>{const arm=furry(armG,{shells:20,dens:34,comb:[0,-.5,0],pore:40}),paw=new THREE.Group();head.add(arm,paw);const p=add(pawG,detail({roughness:.42,sheen:.6,sheenColor:new THREE.Color(.8,.3,.2)},300,.25),0,0,0,paw);p.scale.setScalar(.38);return{s,arm,paw,hair:add(tuft,HM,0,0,0,head)}});
const at=(name,list)=>Object.fromEntries(list.map((o,i)=>[name+'AB'[i],o]));
return{root:chef,rig:{all:chef,hip,body:bod,apron,head,hat,brows:brow,rat,ratBody:rb2,ratHead:rh,ratTail:tailG,...at('legUpper',legs.map(l=>l.h)),...at('legLower',legs.map(l=>l.k)),...at('armUpper',arms.map(m=>m.u)),...at('armLower',arms.map(m=>m.f)),...at('hand',arms.map(m=>m.h)),...at('eye',cEyes),...at('lid',cLids),...at('ratLid',lids),...at('ratArm',side.map(s=>s.arm)),...at('ratPaw',side.map(s=>s.paw)),...at('tuft',side.map(s=>s.hair))}};
}
