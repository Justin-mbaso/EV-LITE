import { test } from "node:test";
import assert from "node:assert/strict";
import { validateProductionEnvironment } from "./production-environment.mjs";
const valid={VITE_API_BASE_URL:"https://api.example.invalid/api",VITE_MAPBOX_ACCESS_TOKEN:"pk.synthetic-test-only"};
test("production builds require an explicit remote API and reject exposed server secrets",()=>{
  assert.equal(validateProductionEnvironment(valid),valid.VITE_API_BASE_URL);
  for(const invalid of [{},{...valid,VITE_API_BASE_URL:"http://localhost:3001/api"},{...valid,VITE_API_BASE_URL:"https://user:password@example.invalid/api"},{...valid,VITE_API_BASE_URL:"https://example.invalid/api?credential=test"},{...valid,VITE_API_BASE_URL:"https://example.invalid"},{...valid,VITE_JWT_SECRET:"synthetic-test-only"},{...valid,VITE_MAPBOX_ACCESS_TOKEN:"sk.synthetic-test-only"}])assert.throws(()=>validateProductionEnvironment(invalid));
});
