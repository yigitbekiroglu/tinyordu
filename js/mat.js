// Gölgelendiriciler: güneş + gölge haritası + gece ışıkları; hepsi aynı U nesnesini paylaşır.
import * as THREE from 'three';
export const U = { uT: { value: 0 }, uN: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSM: { value: null }, uSMM: { value: new THREE.Matrix4() }, uST: { value: 1 }, uPx: { value: .3 }, uR: { value: new THREE.Vector3(1, 0, 0) }, uK: { value: 1.3 }, uLR: { value: new THREE.Vector3(1, 0, 0) }, uLK: { value: 1.2 }, uV: { value: new THREE.Vector3() } };
const LIT = `
uniform float uT,uN,uST,uPx; uniform vec3 uSun; uniform sampler2D uSM; uniform mat4 uSMM;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float shadow(vec3 w,vec3 n){ vec4 s=uSMM*vec4(w+n*uST*1.6,1.); vec3 q=s.xyz*.5+.5; if(q.x<.002||q.x>.998||q.y<.002||q.y>.998)return 1.; return texture2D(uSM,q.xy).r<q.z-.00025?0.:1.; }
vec3 lit(vec3 c,vec3 n,float sh){ float d=max(dot(n,uSun),0.)*sh;
 vec3 day=c*(vec3(.46,.52,.72)*(.80+.2*n.y)+vec3(.90,.79,.57)*d);
 vec3 ngt=c*(vec3(.13,.17,.36)*(.8+.3*n.y)+vec3(.12,.16,.28)*d);
 return mix(day,ngt,uN); }`;
const mk = (v, f, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.u || {}) }, vertexShader: v, fragmentShader: LIT + f, side: o.side ?? THREE.DoubleSide, transparent: !!o.t, depthWrite: o.dw ?? true, blending: o.b ?? THREE.NormalBlending, vertexColors: false });
const depthF = `void main(){gl_FragColor=vec4(1.);}`;
export const depthMat = new THREE.ShaderMaterial({ vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: depthF, side: THREE.DoubleSide });
export const depthInst = new THREE.ShaderMaterial({ vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: depthF, side: THREE.DoubleSide });

// ---- binalar. aC.a = tür/16; aW = duvar boyu, tohum, toplam yükseklik, bayrak(dükkan)
export const cityMat = mk(`attribute vec3 aN; attribute vec4 aC,aW; attribute vec2 aU; varying vec3 vN,vP; varying vec4 vC,vW; varying vec2 vU;
void main(){vN=aN;vC=aC;vW=aW;vU=aU;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `
varying vec3 vN,vP; varying vec4 vC,vW; varying vec2 vU;
void main(){ vec3 n=normalize(vN),c=vC.rgb,e=vec3(0.); float t=floor(vC.a*15.9+.5),len=vW.x,sd=vW.y,H=vW.z,u=vU.x,v=vU.y; float far=smoothstep(.7,1.9,uPx);
 if(t<.5||(t>5.5&&t<7.5)){
  float fh=t>5.5&&t<6.5?3.5:3.,bwid=t>6.5?1.8:t>5.5?2.6:3.1; float nb=max(1.,floor(len/bwid)),bw=len/nb,bi=floor(u/bw),bu=abs(fract(u/bw)-.5)*bw,fl=floor(v/fh),fv=fract(v/fh)*fh; float r=h2(vec2(bi+sd*91.,fl)),br=h1(bi*3.1+sd*57.);
  bool body=v<H-.75&&v>0.; vec3 w=c; float on=0.;
  if(len>2.2&&body){
   if(vW.w>.5&&fl<.5){ if(fv>2.35){ float k=h1(floor(u/4.6)+sd*13.); w=k<.2?vec3(.80,.25,.22):k<.4?vec3(.95,.93,.88):k<.55?vec3(.17,.42,.63):k<.7?vec3(.93,.70,.22):k<.85?vec3(.22,.50,.40):vec3(.45,.25,.55); if(fv<2.5)w*=.6; }
     else if(fv>.3){ w=fract(u/2.3)<.07?c*.8:mix(vec3(.16,.22,.30),vec3(.42,.55,.62),step(.72,fract((u+fv)*.31))); on=step(.35,h1(floor(u/4.6)+sd*5.)); } }
   else if(t>6.5){ w=mix(vec3(.24,.40,.52),vec3(.55,.74,.82),step(.6,fract((u*.6+v)*.08+r*.15))); if(bu>bw*.5-.12||fv<.3)w=c; else on=step(.5,r);}
   else { bool bal=br<.38&&len>7.&&t<.5; float hw=bal?1.05:t>5.5?.85:.62; float y0=bal?.12:.95,y1=2.35;
     if(bu<hw&&fv>y0&&fv<y1){ w=mix(vec3(.17,.23,.33),vec3(.47,.60,.70),step(.80,fract((u+fv*1.3)*.42+r))); if(r>.78&&fv>1.5)w=vec3(.90,.88,.80); if(bu<.05)w=vec3(.93); on=step(.52,h2(vec2(bi+sd*17.,fl+3.))); }
     else if(bu<hw+.14&&fv>y0-.14&&fv<y1+.14) w=mix(c,vec3(1.),.65);
     else if(fv<.16) w=c*.86; }
  } else if(v>=H-.75&&v>0.) w=mix(c,vec3(1.),.28); else if(v<=0.) w=c*.62;
  vec3 avg=mix(c,vec3(.36,.43,.52),len>2.2&&body?.24:0.); w=mix(w,avg,far); on=mix(on,.12*step(2.2,len)*float(body),far);
  c=w; e=on*uN*(r<.7?vec3(1.,.72,.34):vec3(.80,.88,1.))*(.75+.3*r); if(on>.0)c*=1.-.5*uN*on;
 } else if(t<1.5){ float a=fract(v*1.9),b=fract(u*2.6+floor(v*1.9)*.5); float k=(a<.28?.80:1.)*(b<.2?.90:1.)*(.92+.16*h2(floor(vec2(u*2.6,v*1.9)))); c*=mix(k,.95,far);
 } else if(t<2.5){ float k=h2(floor(vP.xz*2.5)); c*=mix(.93+.10*k-(k>.965?.12:0.),.97,far);
 } else if(t<4.5&&t>3.5){ c*=mix(fract(u*1.1)<.18?.84:1.,.97,far); if(v>H-1.7&&v<H-.7&&fract(u/3.)<.7&&H>4.){c=mix(vec3(.45,.60,.68),c,far*.5);e=vec3(.8,.85,1.)*uN*.35*(1.-far);} if(v<3.2&&v>0.&&fract(u/14.)<.28&&len>14.)c=mix(vec3(.42,.46,.52)*(fract(v*2.)<.2?.8:1.),c,far*.6);
 } else if(t<5.5&&t>4.5){ c*=mix(fract(u*.9)<.16?.86:1.,.97,far);
 } else if(t<8.5&&t>7.5){ float nb=max(1.,floor(len/3.4)),bw=len/nb,bu=abs(fract(u/bw)-.5)*bw; float y=v-1.2; float hh=min(H-2.6,5.); bool in_=bu<.62&&y>0.&&(y<hh-.62||length(vec2(bu,y-hh+.62))<.62); bool fr=bu<.85&&y>-.2&&(y<hh-.62||length(vec2(bu,y-hh+.62))<.85); if(len>3.){ if(in_){c=vec3(.20,.33,.42);e=vec3(1.,.75,.38)*uN*.9;} else if(fr)c=mix(c,vec3(1.),.4);} if(fract(v*1.1)<.1)c*=.94;
 } else if(t<9.5&&t>8.5){ e=c*(.15+.85*uN); 
 } else if(t<10.5&&t>9.5){ float k=h2(floor(vec2(u*1.1,v*1.4))); c=k<.55?vec3(.42,.17,.57):k<.86?vec3(.93,.92,.96):vec3(.20,.18,.24); vec2 q=vec2(fract(u*1.1)-.5,fract(v*1.4)); c=q.y>.62&&abs(q.x)<.28?vec3(.85,.66,.52):abs(q.x)>.42||q.y<.14?vec3(.45,.40,.50):c; c=mix(c,mix(vec3(.62,.48,.70),vec3(.74,.62,.80),k),far); }
 gl_FragColor=vec4(lit(c,n,shadow(vP,n))+e,1.); }`);

// ---- zemin + su
export const groundMat = (u) => mk(`attribute float aS; varying vec3 vP,vN; varying float vS; uniform vec4 uRect; varying vec2 vT; attribute vec3 aN;
void main(){vP=position;vS=aS;vN=aN;vT=(position.xz-uRect.xy)/uRect.zw;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `
varying vec3 vP,vN; varying float vS; varying vec2 vT; uniform sampler2D uMap;
void main(){ vec4 m=texture2D(uMap,vec2(vT.x,1.-vT.y)); vec3 n=normalize(vN); float sh=shadow(vP,n);
 if(m.a>.5){ float hill=smoothstep(40.,130.,vP.y); vec3 c=m.rgb; c*=1.+.06*(h2(floor(vP.xz/9.))-.5)*hill; gl_FragColor=vec4(lit(c,n,sh),1.); return; }
 float cs=max(uPx,.45); vec2 q=floor(vP.xz/cs)*cs; float d=vS; float t=floor(uT*5.)/5.;
 vec3 c=mix(vec3(.36,.78,.76),vec3(.11,.50,.66),smoothstep(0.,45.,d)); c=mix(c,vec3(.07,.33,.56),smoothstep(30.,260.,d));
 if(d<.05)c=vec3(.25,.60,.60);
 float w=sin(q.x*.11+q.y*.30+t*.9+sin(q.x*.043)*2.)+sin(q.x*.19-q.y*.21-t*.7)+.7*sin(q.y*.52+t*1.3+q.x*.05); float near=1.-smoothstep(1.2,3.5,uPx);
 c+=vec3(.06,.09,.08)*step(1.55,w)*near; c-=vec3(.02,.04,.03)*step(w,-1.4)*near; if(w>2.1&&h2(floor(q*.8)+floor(t))>.55)c+=.28*near;
 float f=d+1.6*sin(q.x*.13+q.y*.11)+2.2*sin(t*.8+q.x*.03); if(d>.05&&d<26.){ float b=mod(f+t*1.6,11.); if(b<1.1&&h2(floor(q*1.2))>.25)c=mix(c,vec3(.95,1.,.98),.75*(1.-d/26.)); if(d<5.+1.5*sin(t+q.x*.2))c=mix(c,vec3(.94,.99,.97),.8);}
 vec3 o=lit(c,vec3(0.,1.,0.),mix(.45,1.,sh)); o+=uN*step(2.2,w)*vec3(.10,.13,.2)*near; gl_FragColor=vec4(o,1.); }`, { u });

// ---- ağaçlar: kameraya dönük piksel çizimler; gölge için güneşe dönük
const treeV = (dep) => `attribute vec4 aI; attribute vec2 aJ; uniform vec3 uR,uLR; uniform float uK,uLK; varying vec2 vT; varying vec3 vB; varying float vS;
void main(){ vec3 r=${dep ? 'uLR' : 'uR'}; float k=${dep ? '1.08' : 'uK'}; float s=aI.w; vec3 w=aI.xyz+r*position.x*s+vec3(0.,1.,0.)*(position.y*s*k-s*.06); vT=vec2((position.x+.5+aJ.x)/4.,(position.y+aJ.y)/4.); vB=aI.xyz+vec3(0.,s*(.35+.5*position.y),0.); vS=aI.x*.37+aI.z*.71; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const treeMat = mk(treeV(0), `uniform sampler2D uAt; varying vec2 vT; varying vec3 vB; varying float vS;
void main(){ vec4 m=texture2D(uAt,vT); if(m.a<.45)discard; float k=h1(floor(vS)); vec3 c=m.rgb*mix(vec3(.93,.96,.9),vec3(1.09,1.04,1.),k); float sh=shadow(vB+uSun*3.,vec3(0.));
 gl_FragColor=vec4(lit(c,normalize(uSun+vec3(0.,.6,0.)),mix(.35,1.,sh))*1.06,1.); }`, { u: { uAt: { value: null } } });
export const treeDepth = new THREE.ShaderMaterial({ uniforms: treeMat.uniforms, vertexShader: treeV(1), fragmentShader: `uniform sampler2D uAt; varying vec2 vT; void main(){ if(texture2D(uAt,vT).a<.45)discard; gl_FragColor=vec4(1.);}`, side: THREE.DoubleSide });

// ---- hareketli modeller (köşe rengi + örnek rengi). renk.r<0 → örnek rengi
export const modelMat = mk(`attribute vec4 aC; attribute vec3 aN; varying vec3 vN,vP,vC; varying float vE;
void main(){ mat4 m=modelMatrix; vec3 k=vec3(1.);
#ifdef USE_INSTANCING
 m=m*instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
 k=instanceColor;
#endif
 vC=aC.a>.9?k:aC.rgb; vE=aC.a>.4&&aC.a<.6?1.:0.; vN=mat3(m)*aN; vec4 w=m*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, `
varying vec3 vN,vP,vC; varying float vE; void main(){ vec3 n=normalize(vN); gl_FragColor=vec4(lit(vC,n,shadow(vP,n))+vE*uN*vC,1.); }`);
// ---- sokak lambası ışığı: yere düşen sıcak halka
export const glowMat = mk(`attribute vec3 aI; varying vec2 vQ; varying float vK; void main(){ vQ=position.xy; vK=aI.x+aI.z; vec4 p=projectionMatrix*viewMatrix*vec4(aI+vec3(position.x*15.,1.2,position.y*15.),1.); p.z-=.0006; gl_Position=p; }`, `
varying vec2 vQ; varying float vK; void main(){ float d=length(vQ)*2.; float a=floor(max(0.,1.-d)*7.)/7.; gl_FragColor=vec4(vec3(1.,.66,.28)*a*a*.62*uN,1.); }`, { t: true, dw: false, b: THREE.AdditiveBlending });
