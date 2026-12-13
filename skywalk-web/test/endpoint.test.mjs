import { test } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../api/measure.ts";
const req=(authorization)=>new Request("https://skywalk.example/api/measure",{method:"POST",headers:{"Content-Type":"application/json",...(authorization?{authorization}:{})},body:JSON.stringify({address:"100 Example Street"})});
test("no external lookup while the deployment is off or unauthorized", async ()=>{
 const orig=globalThis.fetch;
 globalThis.fetch=async()=>assert.fail("outbound fetch denied in test");
 try{
 process.env.SKYWALK_SOLAR_ENABLED="false";
 assert.deepEqual(await (await GET()).json(),{available:false});
 assert.equal((await POST(req())).status,503);
 process.env.SKYWALK_SOLAR_ENABLED="true";process.env.GOOGLE_API_KEY="synthetic";
 process.env.SKYWALK_ACCESS_CODE="x".repeat(32);
 assert.deepEqual(await (await GET()).json(),{available:true});
 assert.equal((await POST(req("Bearer wrong"))).status,401);
 }finally{globalThis.fetch=orig;}
});
test("authorized synthetic lookup returns area and facets, never the API key or guessed edges", async ()=>{
  const orig=globalThis.fetch;
  const currentAddress={lat:38.6,lng:-90.2};
  let calls=0;
  process.env.SKYWALK_SOLAR_ENABLED="true";
  process.env.GOOGLE_API_KEY="private-test-credential";
  process.env.SKYWALK_ACCESS_CODE="x".repeat(32);
  try {
    globalThis.fetch=async url=>{
      calls++;
      if (String(url).includes("geocode")) {
        return Response.json({status:"OK",results:[{types:["street_address"],geometry:{location_type:"ROOFTOP",location:currentAddress}}]});
      }
      return Response.json({imageryQuality:"HIGH",boundingBox:{sw:{latitude:38.59,longitude:-90.21},ne:{latitude:38.61,longitude:-90.19}},
        solarPotential:{wholeRoofStats:{areaMeters2:150},roofSegmentStats:[{stats:{areaMeters2:75},pitchDegrees:22,azimuthDegrees:90}]}});
    };
    const response=await POST(req("Bearer "+"x".repeat(32)));
    assert.equal(response.status,200);
    assert.equal(calls,2);
    const payload=await response.json();
    assert.deepEqual(payload,{totalSqFt:1615,faces:[{side:"East",pitch:22,areaSqFt:807}],imageryDate:null});
  }finally{globalThis.fetch=orig;}
});
