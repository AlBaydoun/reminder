import{e as y,u as x,aI as u,o as p,aJ as v,f as _,aK as j}from"./index-CUgXovrZ.js";import{a as t,j as a}from"./motion-CtLSxk_T.js";/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=y("Save",[["path",{d:"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",key:"1c8476"}],["path",{d:"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7",key:"1ydtos"}],["path",{d:"M7 3v4a1 1 0 0 0 1 1h7",key:"t51u73"}]]);/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const F=y("Type",[["polyline",{points:"4 7 4 4 20 4 20 7",key:"1nosan"}],["line",{x1:"9",x2:"15",y1:"20",y2:"20",key:"swin9y"}],["line",{x1:"12",x2:"12",y1:"4",y2:"20",key:"1tx1rr"}]]),g=["handwriting","display","serif","sans","mono"],N={handwriting:"Handwriting",display:"Display",serif:"Serif",sans:"Sans",mono:"Mono"};function M({value:i,onChange:h,filterByLocale:d=!0}){const{dict:n,locale:f}=x(),[o,k]=t.useState(""),m=j(f),l=t.useMemo(()=>d?u.filter(e=>e.scripts.includes(m)):u,[d,m]),r=t.useMemo(()=>{const e=o.trim().toLowerCase();return e?l.filter(c=>c.name.toLowerCase().includes(e)):l},[l,o]);return t.useEffect(()=>{p(i)},[i]),t.useEffect(()=>{v(r.slice(0,14).map(e=>e.id))},[r]),a.jsxs("div",{className:"font-picker",children:[a.jsx("input",{className:"input font-picker__search",value:o,placeholder:n.canvas.fontSearch,onChange:e=>k(e.target.value),"aria-label":n.canvas.fontSearch}),a.jsxs("div",{className:"font-picker__list",children:[g.map(e=>{const c=r.filter(s=>s.category===e);return c.length?a.jsxs("div",{className:"font-picker__group",children:[a.jsx("p",{className:"font-picker__heading faint",children:N[e]}),c.map(s=>a.jsx("button",{className:`font-picker__item ${i===s.id?"is-active":""}`,style:{fontFamily:s.stack},onClick:()=>{p(s.id),h(s.id)},onMouseEnter:()=>void p(s.id),title:s.name,children:s.name},s.id))]},e):null}),!r.length&&a.jsx("p",{className:"muted font-picker__empty",children:n.common.empty})]}),a.jsx("p",{className:"faint font-picker__preview",style:{fontFamily:_(i)?.stack},children:n.item.titlePlaceholder})]})}export{M as F,E as S,F as T};
//# sourceMappingURL=FontPicker-BNsMwsig.js.map
