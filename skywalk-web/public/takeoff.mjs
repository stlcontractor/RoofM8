function number(raw, label, min, max) {
  if (raw === "" || raw == null) throw new Error(label + " is required.");
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(label + " must be between " + min + " and " + max + ".");
  return n;
}
export function measuredArea(faces) {
  if (!Array.isArray(faces) || faces.length < 1 || faces.length > 20) throw new Error("Enter 1 to 20 roof faces.");
  return faces.map((f,i) => {
    const prefix = "Face " + (i+1) + " ";
    const length = number(f.length,prefix+"length",0.1,1000);
    const run = number(f.run,prefix+"horizontal run",0.1,1000);
    const rise = number(f.rise,prefix+"pitch",0,36);
    const shape = f.shape === "triangle" ? 0.5 : 1;
    return length * run * Math.hypot(1,rise/12) * shape;
  }).reduce((a,b)=>a+b,0);
}
const packs = (needed, coverage) => Math.ceil(needed / coverage - 1e-10);
export function takeoff({area,waste,bundle,roll,edges,ridge,stick,cap}) {
  const a = number(area,"Roof area",0.01,20000000);
  const w = number(waste,"Waste percentage",0,40);
  const b = number(bundle,"Shingle bundle coverage",0.01,1000);
  const optional = (v,label,lower,upper) => v == null || v === "" ? null : number(v,label,lower,upper);
  const r = optional(roll,"Underlayment roll coverage",0.01,5000);
  const e = optional(edges,"Measured drip edge",0,100000);
  const h = optional(ridge,"Measured ridge and hips",0,100000);
  const d = optional(stick,"Effective drip-edge piece length",0.01,100);
  const c = optional(cap,"Effective cap bundle coverage",0.01,100);
  const adjusted = a * (1 + w / 100);
  return { area:a, waste:w, adjusted, squares:a/100, adjustedSquares:adjusted/100,
    bundles:packs(adjusted,b), rolls:r === null ? null : packs(a,r),
    drip:e === null || d === null ? null : packs(e,d), caps:h === null || c === null ? null : packs(h,c) };
}
