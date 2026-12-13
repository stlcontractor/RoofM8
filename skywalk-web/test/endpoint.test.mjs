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
