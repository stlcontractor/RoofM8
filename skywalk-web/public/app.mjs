import { measuredArea, takeoff } from "./takeoff.mjs";
const by = id => document.getElementById(id);
const faceWrap = by("faces");
const planner = by("planner");
const editable = ["waste","bundle","roll","edges","stick","ridge","cap"];
let mode = "manual", aerial = null, saved = null;
const fmt = (n,digits=2) => n.toLocaleString("en-US",{maximumFractionDigits:digits});
function resequence() {
  const faces = [...faceWrap.children];
  faces.forEach((node,i)=>{ node.querySelector("legend").textContent = "Face " + (i+1); node.querySelector(".remove").disabled = faces.length === 1; });
  by("add").disabled = faces.length >= 20;
}
function invalidate() {
  saved = null;
  by("output").hidden = true;
  by("result-state").textContent = "Calculate to update your takeoff.";
}
function addFace(values={}) {
  if (faceWrap.children.length >= 20) return;
  const node = by("face-template").content.firstElementChild.cloneNode(true);
  for (const selector of ["shape","length","run","rise"]) if (values[selector] !== undefined) node.querySelector("."+selector).value = values[selector];
  node.querySelector(".remove").addEventListener("click",()=>{ node.remove(); resequence(); invalidate(); by("add").focus(); });
  faceWrap.append(node);
  resequence();
  invalidate();
  return node;
}
function setMode(next) {
  mode = next;
  by("manual").hidden = mode !== "manual";
  by("sat").hidden = mode !== "sat";
  for (const input of faceWrap.querySelectorAll("input,select")) input.disabled = mode !== "manual";
  by("manual-tab").setAttribute("aria-pressed",String(mode === "manual"));
  by("sat-tab").setAttribute("aria-pressed",String(mode === "sat"));
  by("error").hidden=true;
  invalidate();
}
by("manual-tab").onclick=()=>setMode("manual");
by("sat-tab").onclick=()=>setMode("sat");
by("manual-return").onclick=()=>{setMode("manual");by("manual-tab").focus();};
by("add").onclick=()=>addFace()?.querySelector(".length").focus();
by("example").onclick=()=>{faceWrap.replaceChildren();addFace({length:40,run:15,rise:6});addFace({length:40,run:15,rise:6});planner.requestSubmit();};
by("planner").addEventListener("input",invalidate);
addFace();
by("result-state").textContent="Your totals will appear here.";

function rows(t) {
  const optional=n=>n===null?"Not calculated":String(n);
  return [
    ["Source", t.source], ["Roof area (sq. ft.)",fmt(t.area)], ["Roofing squares",fmt(t.squares)],
    ["Shingle waste (%)",fmt(t.waste)], ["Area with shingle waste (sq. ft.)",fmt(t.adjusted)],
    ["Shingle bundles",String(t.bundles)], ["Underlayment rolls",optional(t.rolls)],
    ["Drip-edge pieces",optional(t.drip)], ["Ridge/hip cap bundles",optional(t.caps)]
  ];
}
planner.addEventListener("submit", event => {
  event.preventDefault();by("error").hidden=true;
  try {
    if (mode === "sat" && !aerial) throw new Error("Complete a satellite lookup or switch to field dimensions.");
    const faces = [...faceWrap.children].map(node=>Object.fromEntries(["shape","length","run","rise"].map(k=>[k,node.querySelector("."+k).value])));
    const area = mode === "sat" ? aerial.totalSqFt : measuredArea(faces);
    const params = Object.fromEntries(editable.map(k=>[k,by(k).value]));
    const result = takeoff({area,...params});
    saved = {...result,source:mode==="sat"?"Google Solar aerial estimate":"User-entered field dimensions"};
    by("area").textContent=fmt(area);
    by("rows").replaceChildren(...rows(saved).slice(0,1).concat(rows(saved).slice(2)).map(([label,value])=>{
      const div=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=label;dd.textContent=value;div.append(dt,dd);return div;
    }));
    by("result-state").textContent="Takeoff calculated.";
    by("output").hidden=false;
    by("results").focus();
  } catch(e) { by("error").textContent=e.message;by("error").hidden=false; }
});
by("download").onclick=()=>{
  if(!saved)return;
  const quote=value=>'"'+String(value).replaceAll('"','""')+'"';
  const csv=[["Item","Quantity"],...rows(saved),["Note","Planning only. Verify measurements and actual product coverage."]].map(row=>row.map(quote).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="skywalk-roof-takeoff.csv";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
by("print").onclick=()=>window.print();
by("address").addEventListener("input",()=>{aerial=null;by("sat-faces").replaceChildren();invalidate();});
fetch("/api/measure",{cache:"no-store"}).then(async r=>{
  if(!r.ok)throw new Error();
  const {available}=await r.json();
  by("sat-state").textContent=available?"Enter the job address to check aerial coverage. Edge measurements still need field verification.":"Satellite lookup is offline. Use field dimensions to build your takeoff.";
  by("sat-form").hidden=!available;
}).catch(()=>{by("sat-state").textContent="Satellite lookup is offline. Use field dimensions to build your takeoff.";});
by("sat-form").addEventListener("submit", async event=>{
  event.preventDefault();
  aerial=null;by("sat-faces").replaceChildren();invalidate();
  const form=event.currentTarget;
  const controls=[...form.querySelectorAll("button,input")];
  const address=by("address").value.trim();
  const code=by("access").value;
  by("access").value="";
  controls.forEach(c=>c.disabled=true);
  by("sat-state").textContent="Checking roof coverage…";
  try {
    const r=await fetch("/api/measure",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","Authorization":"Bearer "+code},body:JSON.stringify({address})});
    const data=await r.json();
    if(!r.ok)throw new Error(data.message||"Lookup unavailable.");
    aerial=data;
    by("sat-state").textContent=fmt(data.totalSqFt)+" sq. ft. aerial estimate"+(data.imageryDate?" · imagery "+data.imageryDate:"")+". Calculate the takeoff below.";
    const list=document.createElement("ul");
    for(const face of data.faces){const li=document.createElement("li");li.textContent=face.side+" · "+fmt(face.pitch)+"° · "+fmt(face.areaSqFt)+" sq. ft.";list.append(li);}
    by("sat-faces").append(list);
  } catch(e){by("sat-state").textContent=e.message;}
  finally{controls.forEach(c=>c.disabled=false);}
});
