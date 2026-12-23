import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { connectToDatabase } from "./db.js";

test("concurrent cold requests share one connection attempt and failed attempts can be retried", async context => {
  process.env.MONGODB_URI="mongodb://example.invalid/";process.env.MONGODB_DB="synthetic_configuration";
  let release!:()=>void,calls=0,fakeState=0;
  Object.defineProperty(mongoose.connection,"readyState",{configurable:true,get:()=>fakeState});
  const gate=new Promise<void>(resolve=>{release=resolve});
  const mock=context.mock.method(mongoose,"connect",async()=>{calls++;await gate;fakeState=1;Object.defineProperty(mongoose.connection,"db",{configurable:true,value:{databaseName:"synthetic_configuration"}});return mongoose;});
  const pending=Array.from({length:8},()=>connectToDatabase());release();await Promise.all(pending);assert.equal(calls,1);
  await connectToDatabase();assert.equal(calls,1);
  fakeState=0;mock.mock.restore();
  const failure=Object.assign(new Error("synthetic failure"),{name:"MongoNetworkError"});let attempts=0;
  context.mock.method(mongoose,"connect",async()=>{attempts++;if(attempts===1)throw failure;fakeState=1;return mongoose;});
  await assert.rejects(connectToDatabase(),error=>error===failure);await connectToDatabase();assert.equal(attempts,2);fakeState=0;
});
