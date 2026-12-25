import{a as u,j as t}from"./motion-CtLSxk_T.js";import{b as x,C as W,S as z,O as A,V as O,u as j,a1 as N,$ as _,t as L,D as F,a2 as B,d as R,M as H,a0 as V}from"./three-DeNNk91g.js";import{N as U,E as $,B as X,V as K}from"./Nebula-DxbQ83cq.js";import{aj as J}from"./index-CUgXovrZ.js";const P=`
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  uniform float uOctaves;
  float fbm(vec3 p) {
    float total = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      if (float(i) >= uOctaves) break;
      total += noise(p) * amplitude;
      p *= 2.03;
      amplitude *= 0.5;
    }
    return total;
  }
`,C=`
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    // The mesh is a sphere, so the direction from its centre is its normal —
    // exact at any level of detail, with no faceting.
    vObject = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * vObject);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`,Q=`
  precision highp float;
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  uniform vec3 uColor;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform vec3 uRim;
  uniform vec3 uLightDir;
  uniform float uSeed;
  uniform float uType;
  uniform float uTime;
  uniform float uGlow;
  uniform float uAmbient;
  ${P}

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 p = vObject * 2.0 + vec3(uSeed * 13.7, uSeed * 7.3, uSeed * 3.1);
    vec3 albedo;
    float gloss = 0.25;

    if (uType < 0.5) {
      // Gas giant: bands around the axis, pulled about by turbulence, with a storm or two.
      float warp = fbm(p * 1.4 + vec3(uTime * 0.015, 0.0, 0.0));
      float bands = sin(vObject.y * (7.0 + uSeed * 5.0) + warp * 3.2 + uSeed * 6.283) * 0.5 + 0.5;
      albedo = mix(uColor, uColorB, smoothstep(0.2, 0.8, bands));
      float storm = fbm(p * 3.6 + vec3(0.0, 0.0, uTime * 0.01));
      albedo = mix(albedo, uColorC, smoothstep(0.58, 0.78, storm) * 0.55);
    } else if (uType < 1.5) {
      // Rocky: seas and land, a little relief, and ice at the poles.
      float land = fbm(p * 1.5);
      float coast = smoothstep(0.44, 0.52, land);
      vec3 ground = mix(uColor, uColorB, smoothstep(0.3, 0.75, fbm(p * 4.5)));
      albedo = mix(uColorC, ground, coast);
      gloss = mix(0.7, 0.12, coast);
      float cap = smoothstep(0.74, 0.86, abs(vObject.y) + (fbm(p * 3.0) - 0.5) * 0.25);
      albedo = mix(albedo, vec3(0.94, 0.96, 1.0), cap * 0.85);
    } else {
      // Icy: marbled, folded back on itself.
      float fold = fbm(p * 1.8 + fbm(p * 1.8 + 3.0) * 2.2);
      albedo = mix(uColorC, uColor, smoothstep(0.22, 0.62, fold));
      albedo = mix(albedo, uColorB, smoothstep(0.6, 0.85, fold));
      gloss = 0.55;
    }

    // A soft terminator rather than a hard one: thick air scatters the light round.
    float ndl = dot(n, uLightDir);
    float day = smoothstep(-0.2, 0.65, ndl);
    vec3 lit = albedo * (uAmbient + (1.05 - uAmbient) * day);
    // The night side keeps a breath of its own colour, so a world is still
    // recognisably its category when seen from behind.
    lit += uColor * 0.07 * (1.0 - day);

    vec3 halfway = normalize(uLightDir + v);
    lit += vec3(pow(max(dot(n, halfway), 0.0), 48.0) * gloss * day);

    // Atmosphere: brightest where you look through the most of it.
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.6);
    lit += uRim * fresnel * (0.5 + uGlow) * (0.3 + 0.7 * day);

    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,Y=`
  precision highp float;
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  uniform vec3 uRim;
  uniform vec3 uLightDir;
  uniform float uGlow;
  uniform float uInner;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vWorld);
    // On the back faces this runs from 0 at the outer edge up to the
    // planet's own limb, where the glow is strongest.
    float depth = clamp(-dot(n, v) / uInner, 0.0, 1.0);
    float glow = pow(depth, 2.4);
    float day = smoothstep(-0.55, 0.5, dot(n, uLightDir));
    float alpha = glow * (0.28 + 0.72 * day) * (0.55 + uGlow);
    gl_FragColor = vec4(uRim, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,Z=`
  precision highp float;
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  uniform float uTime;
  uniform float uGain;
  ${P}
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vWorld);
    // Granulation: two layers of slow churn.
    float churn = fbm(vObject * 3.0 + vec3(0.0, uTime * 0.06, 0.0));
    float fine = fbm(vObject * 9.0 - vec3(uTime * 0.09, 0.0, 0.0));
    vec3 color = mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.86, 0.5), smoothstep(0.25, 0.7, churn));
    color = mix(color, vec3(1.0, 0.97, 0.85), smoothstep(0.5, 0.8, fine) * 0.6);
    // Brighter toward the middle, as a star is.
    float limb = pow(max(dot(n, v), 0.0), 0.45);
    gl_FragColor = vec4(color * (0.75 + 0.75 * limb) * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,q=`
  varying vec2 vPlane;
  void main() {
    vPlane = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,ee=`
  precision highp float;
  varying vec2 vPlane;
  uniform vec3 uColor;
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  void main() {
    float r = length(vPlane);
    float t = (r - uInner) / (uOuter - uInner);
    float edge = smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.82, 1.0, t));
    float lines = 0.55 + 0.45 * sin(t * 46.0) * sin(t * 17.0 + 1.3);
    float alpha = edge * lines * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,te={gas:0,rocky:1,icy:2};function oe(e){let o=2166136261;for(let a=0;a<e.length;a++)o^=e.charCodeAt(a),o=Math.imul(o,16777619);return(o>>>0)/4294967295}function ae(e){return e<.4?"gas":e<.75?"rocky":"icy"}function re(e,o,a){const r={h:0,s:0,l:0};e.getHSL(r);const n=(a-.5)*.1,s=new x().setHSL((r.h+.06+n+1)%1,Math.min(1,r.s*.85),Math.min(.82,r.l+.2)),i=o==="rocky"?new x().setHSL((r.h+.58)%1,Math.min(1,r.s*.9+.1),.2):new x().setHSL((r.h-.07+n+1)%1,Math.min(1,r.s+.1),Math.max(.12,r.l-.3)),l=new x().setHSL(r.h,Math.min(1,r.s*.7),Math.min(.88,r.l+.28));return{base:e.clone(),light:s,deep:i,rim:l}}function ne(e){const o=ae(e.seed),a=re(e.color,o,e.seed);return{uColor:{value:a.base},uColorB:{value:a.light},uColorC:{value:a.deep},uRim:{value:a.rim},uLightDir:{value:e.lightDir},uSeed:{value:e.seed},uType:{value:te[o]},uTime:{value:0},uGlow:{value:0},uAmbient:{value:e.ambient},uOctaves:{value:e.octaves}}}const se={vertexShader:C,fragmentShader:Q},ie={vertexShader:C,fragmentShader:Y},le={vertexShader:C,fragmentShader:Z},ce={vertexShader:q,fragmentShader:ee},M=1.22,ue=Math.sqrt(1-1/(M*M)),me=new x("#ff4d6d"),de=Math.PI*(3-Math.sqrt(5));function fe(e){const o=Date.now();return e.map((a,r)=>{const n=r*de-Math.PI/6,s=6.5+Math.sqrt(r+.5)*4.9,i=Math.sin(r*1.7)*2.8,l=a.totalDescendants,m=1.1+Math.min(1.9,Math.log2(l+2)*.42),h=l>0?a.doneDescendants/l:a.item.status==="done"?1:0,d=G(a,o);return{node:a,position:new O(Math.cos(n)*s,i,Math.sin(n)*s),radius:m,color:new x(a.item.color||J(a.item.title)),orbitRadius:m+1.5,orbitSpeed:.16+r%5*.035,phase:r*1.3,overdue:d,progress:h}})}function G(e,o){return e.item.status==="open"&&e.item.dueAt&&new Date(e.item.dueAt).getTime()<o?!0:e.children.some(a=>G(a,o))}function he({layout:e,selected:o,onSelect:a,onEnter:r,quality:n,theme:s}){const i=u.useRef(null),l=u.useRef(null),[m,h]=u.useState(!1),d=u.useMemo(()=>{const c=ne({color:e.color,seed:oe(e.node.item.id),lightDir:e.position.clone().negate().normalize(),octaves:n==="full"?5:3,ambient:s==="light"?.34:.15});return e.overdue&&(c.uRim.value=c.uRim.value.clone().lerp(me,.85)),{...c,uInner:{value:ue}}},[e,n,s]),f=u.useMemo(()=>e.node.children.slice(0,n==="full"?10:5).map((c,p,g)=>({child:c,angle:p/Math.max(1,g.length)*Math.PI*2,distance:e.orbitRadius+p%3*.42,speed:.5+p%4*.16,size:.14+(c.totalDescendants>0?.08:0),done:c.item.status==="done"})),[e,n]);j((c,p)=>{if(!i.current||!l.current)return;l.current.rotation.y+=p*.18;const g=c.clock.elapsedTime,D=e.overdue?1+Math.sin(g*3+e.phase)*.055:1,k=(m||o?1.14:1)*D,S=i.current.scale.x;i.current.scale.setScalar(S+(k-S)*Math.min(1,p*8)),i.current.position.y=e.position.y+Math.sin(g*.5+e.phase)*.22,d.uTime.value=g;const I=(o?.9:m?.55:0)+(e.overdue?.25+Math.sin(g*3+e.phase)*.2:0);d.uGlow.value+=(I-d.uGlow.value)*Math.min(1,p*6)});const v=n==="full"?64:36,w=e.orbitRadius-.26,y=e.orbitRadius+.26,E=u.useMemo(()=>({uColor:{value:e.color},uInner:{value:w},uOuter:{value:y},uOpacity:{value:s==="light"?.55:.4}}),[e.color,w,y,s]);return t.jsxs("group",{ref:i,position:e.position,children:[t.jsxs("mesh",{ref:l,onClick:c=>{c.stopPropagation(),a(e.node.item.id)},onDoubleClick:c=>{c.stopPropagation(),r(e.node.item.id)},onPointerOver:c=>{c.stopPropagation(),h(!0),document.body.style.cursor="pointer"},onPointerOut:()=>{h(!1),document.body.style.cursor=""},children:[t.jsx("sphereGeometry",{args:[e.radius,v,Math.round(v*.75)]}),t.jsx("shaderMaterial",{uniforms:d,...se})]}),t.jsxs("mesh",{scale:M,raycast:()=>null,children:[t.jsx("sphereGeometry",{args:[e.radius,v,Math.round(v*.75)]}),t.jsx("shaderMaterial",{uniforms:d,...ie,side:L,transparent:!0,depthWrite:!1,blending:s==="light"?N:_})]}),t.jsxs("mesh",{rotation:[Math.PI/2.1,0,0],raycast:()=>null,children:[t.jsx("ringGeometry",{args:[w,y,128]}),t.jsx("shaderMaterial",{uniforms:E,...ce,side:F,transparent:!0,depthWrite:!1})]}),t.jsxs("mesh",{rotation:[Math.PI/2.1,0,0],raycast:()=>null,children:[t.jsx("torusGeometry",{args:[e.orbitRadius,.05,8,128,Math.PI*2*Math.max(.02,e.progress)]}),t.jsx("meshBasicMaterial",{color:e.progress>=1?"#3ddc97":"#ffffff",transparent:!0,opacity:.95})]}),f.map((c,p)=>t.jsx(pe,{...c,color:e.color,index:p,trails:n==="full",onSelect:()=>a(c.child.item.id)},c.child.item.id)),t.jsx(B,{center:!0,position:[0,-e.radius*M,0],style:{pointerEvents:"none"},zIndexRange:[8,0],children:t.jsxs("div",{className:`galaxy-label ${o?"is-selected":""}`,children:[t.jsx("span",{className:"galaxy-label__icon",children:e.node.item.icon||"🌐"}),t.jsx("span",{className:"galaxy-label__title",children:e.node.item.title}),e.node.totalDescendants>0&&t.jsxs("span",{className:"galaxy-label__count mono",children:[e.node.doneDescendants,"/",e.node.totalDescendants]})]})})]})}function pe({angle:e,distance:o,speed:a,size:r,done:n,color:s,index:i,trails:l,onSelect:m}){const h=u.useRef(null);return j(d=>{if(!h.current)return;const f=d.clock.elapsedTime*a+e;h.current.position.set(Math.cos(f)*o,Math.sin(f*.7+i)*.35,Math.sin(f)*o)}),t.jsxs("mesh",{ref:h,onClick:d=>{d.stopPropagation(),m()},children:[t.jsx("sphereGeometry",{args:[r,12,12]}),t.jsx("meshStandardMaterial",{color:n?"#3ddc97":s,emissive:n?"#3ddc97":s,emissiveIntensity:n?.25:l?.75:.6,roughness:.5,transparent:!0,opacity:n?.45:1})]})}let b=null;function T(){if(b)return b;const e=256,o=document.createElement("canvas");o.width=o.height=e;const a=o.getContext("2d"),r=a.createRadialGradient(e/2,e/2,0,e/2,e/2,e/2);return r.addColorStop(0,"rgba(255,255,255,1)"),r.addColorStop(.18,"rgba(255,255,255,0.55)"),r.addColorStop(.45,"rgba(255,255,255,0.14)"),r.addColorStop(1,"rgba(255,255,255,0)"),a.fillStyle=r,a.fillRect(0,0,e,e),b=new V(o),b}function ve({quality:e,theme:o}){const a=u.useRef(null),r=u.useMemo(()=>({uTime:{value:0},uOctaves:{value:e==="full"?5:3},uGain:{value:o==="light"?.82:1.5}}),[e,o]);j(s=>{r.uTime.value=s.clock.elapsedTime,a.current&&a.current.scale.setScalar(13+Math.sin(s.clock.elapsedTime*.7)*.6)});const n=o==="light"?N:_;return t.jsxs("group",{children:[t.jsxs("mesh",{raycast:()=>null,children:[t.jsx("sphereGeometry",{args:[2.1,48,36]}),t.jsx("shaderMaterial",{uniforms:r,...le})]}),t.jsx("sprite",{ref:a,scale:13,raycast:()=>null,children:t.jsx("spriteMaterial",{map:T(),color:o==="light"?"#ff9a1f":"#ffb655",transparent:!0,opacity:o==="light"?.95:.8,depthWrite:!1,blending:n})}),t.jsx("sprite",{scale:34,raycast:()=>null,children:t.jsx("spriteMaterial",{map:T(),color:o==="light"?"#ffab3d":"#ff9a5c",transparent:!0,opacity:o==="light"?.5:.22,depthWrite:!1,blending:n})}),t.jsx("pointLight",{intensity:520,decay:2,color:"#fff1d6"})]})}function ge({target:e,spread:o,steering:a}){const r=R(l=>l.camera),n=R(l=>l.size.width/Math.max(1,l.size.height)),s=u.useMemo(()=>{const l=(o+3)/(Math.tan(H.degToRad(r.fov/2))*n),m=Math.min(70,Math.max(20+o*.9,l*.9));return new O(0,m*(n<1?.85:.6),m)},[o,n,r.fov]),i=u.useRef(s.clone());return u.useEffect(()=>{a.current=!0},[e,s,a]),j((l,m)=>{a.current&&(e?i.current.set(e.x*1.45,e.y+4.5,e.z*1.45+9):i.current.copy(s),r.position.lerp(i.current,Math.min(1,m*1.6)),r.position.distanceTo(i.current)<.05&&(a.current=!1))}),null}function we({nodes:e,focusedId:o,onSelect:a,onEnter:r,quality:n,theme:s}){const i=u.useMemo(()=>fe(e),[e]),l=u.useMemo(()=>i.find(f=>f.node.item.id===o)?.position??null,[i,o]),m=u.useCallback(()=>a(""),[a]),h=u.useRef(!0),d=u.useMemo(()=>i.reduce((f,v)=>Math.max(f,v.position.length()+v.radius),10),[i]);return t.jsxs(W,{camera:{position:[0,8,22],fov:55},dpr:n==="full"?[1,2]:[1,1.4],gl:{antialias:n==="full",powerPreference:"high-performance"},onPointerMissed:m,children:[t.jsx("color",{attach:"background",args:[s==="light"?"#e4e8f7":"#05060f"]}),t.jsx(U,{theme:s,intensity:s==="light"?1.25:1}),t.jsx(z,{radius:90,depth:50,count:n==="full"?3500:1200,factor:4,fade:!0,speed:.6}),t.jsx("ambientLight",{intensity:s==="light"?1:.3}),t.jsx(ve,{quality:n,theme:s}),i.map(f=>t.jsx(he,{layout:f,selected:f.node.item.id===o,onSelect:a,onEnter:r,quality:n,theme:s},f.node.item.id)),t.jsx(ge,{target:l,spread:d,steering:h}),t.jsx(A,{enablePan:!1,enableDamping:!0,dampingFactor:.08,minDistance:8,maxDistance:84,maxPolarAngle:Math.PI*.85,onStart:()=>{h.current=!1}}),n==="full"&&t.jsxs($,{children:[t.jsx(X,{intensity:s==="light"?.3:.85,luminanceThreshold:s==="light"?.75:.28,luminanceSmoothing:.9,mipmapBlur:!0}),t.jsx(K,{eskil:!1,offset:.2,darkness:s==="light"?.3:.8})]})]})}export{we as GalaxyScene};
//# sourceMappingURL=GalaxyScene-BVQIgokt.js.map
