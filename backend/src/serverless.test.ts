import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";

test("serverless Express import, liveness, exact CORS and auth validation require no database",async()=>{
  process.env.NODE_ENV="production";process.env.VERCEL="1";
  delete process.env.MONGODB_URI;delete process.env.MONGODB_DB;delete process.env.JWT_SECRET;delete process.env.OPENAI_API_KEY;
  process.env.CORS_ORIGINS="https://frontend.example.invalid";
  const {default:app}=await import("./index.js");
  const server=app.listen(0,"127.0.0.1");await once(server,"listening");const address=server.address();assert.ok(address&&typeof address!=="string");const base=`http://127.0.0.1:${address.port}`;
  try{
    assert.equal((await fetch(base+"/health")).status,200);
    const readiness=await fetch(base+"/ready");assert.equal(readiness.status,503);const readyBody=await readiness.json();assert.ok(readyBody&&typeof readyBody==="object"&&"configuration" in readyBody);assert.equal(readyBody.configuration,"DATABASE_CONFIGURATION_REQUIRED");
    const allowed=await fetch(base+"/api/auth/login",{method:"OPTIONS",headers:{Origin:"https://frontend.example.invalid","Access-Control-Request-Method":"POST"}});assert.equal(allowed.headers.get("access-control-allow-origin"),"https://frontend.example.invalid");
    const denied=await fetch(base+"/api/auth/login",{method:"OPTIONS",headers:{Origin:"https://frontend.example.invalid.attacker.invalid","Access-Control-Request-Method":"POST"}});assert.equal(denied.headers.get("access-control-allow-origin"),null);
    process.env.MONGODB_URI="mongodb://example.invalid/";process.env.MONGODB_DB="synthetic_configuration";process.env.JWT_SECRET="synthetic-not-a-deployment-secret-".repeat(3);
    assert.equal((await fetch(base+"/api/vehicle-images/resolve?make=Honda&model=e&year=2020")).status,401);
    const invalid=await fetch(base+"/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"not-an-email",password:""})});assert.equal(invalid.status,400);
    const malformed=await fetch(base+"/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:"{"});assert.equal(malformed.status,400);const invalidBody=await malformed.json();assert.ok(invalidBody&&typeof invalidBody==="object"&&"code" in invalidBody);assert.equal(invalidBody.code,"INVALID_REQUEST");
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});
