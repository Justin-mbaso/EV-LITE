import { test } from "node:test";
import assert from "node:assert/strict";
import { authenticationFailure, isDatabaseUnavailableError } from "./httpErrors.js";
test("database failures do not masquerade as an incorrect password or expired session",()=>{
  for(const name of ["MongooseServerSelectionError","MongoNetworkError","MongoAPIError"]){const error=Object.assign(new Error("private connection details must not be returned"),{name});assert.equal(isDatabaseUnavailableError(error),true);const failure=authenticationFailure(error,401,"Login failed");assert.equal(failure.status,503);assert.equal(failure.body.code,"DATABASE_UNAVAILABLE");assert.equal(JSON.stringify(failure).includes("private connection"),false);}
  assert.deepEqual(authenticationFailure(new Error("Invalid email or password"),401,"Login failed"),{status:401,body:{error:"Invalid email or password"}});
  assert.equal(authenticationFailure(new Error("private internal details"),401,"Login failed").status,500);
  assert.equal(authenticationFailure(Object.assign(new Error("private duplicate value"),{code:11000}),400,"Registration failed").body.error,"Email already registered");
});
