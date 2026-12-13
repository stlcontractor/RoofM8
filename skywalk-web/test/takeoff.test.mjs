import test from "node:test";
import assert from "node:assert/strict";
import { measuredArea,takeoff } from "../public/takeoff.mjs";
test("two 40x15 faces with 6/12 pitch match a gable roof",()=>{
 const area=measuredArea([{length:40,run:15,rise:6},{length:40,run:15,rise:6}]);
 assert.equal(Math.round(area*100),134164);
 const r=takeoff({area,waste:10,bundle:33.33,roll:400});
 assert.equal(r.bundles,45); assert.equal(r.rolls,4);assert.equal(r.drip,null);assert.equal(r.caps,null);
});
test("triangle uses half the horizontal rectangle and the selected slope",()=>assert.equal(measuredArea([{length:40,run:15,rise:0,shape:"triangle"}]),300));
test("uses supplied edge counts and rounds effective coverage up",()=>{const r=takeoff({area:100,waste:10,bundle:25,edges:103,stick:10,ridge:40,cap:20});assert.equal(r.drip,11);assert.equal(r.caps,2);});
test("rejects missing, negative and excessive values",()=>{assert.throws(()=>measuredArea([{length:40,run:"",rise:6}]));assert.throws(()=>takeoff({area:100,waste:-1,bundle:33}));assert.throws(()=>takeoff({area:100,waste:41,bundle:33}));});
