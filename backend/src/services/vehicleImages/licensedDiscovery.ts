import { discoverCommonsCandidates,evaluateCommonsCandidate,type CommonsCandidate } from "./commons.js";
import { discoverOpenverseCandidates } from "./openverse.js";
import type { ImageIdentity } from "./identity.js";

type Source = readonly [string,(identity:ImageIdentity)=>Promise<CommonsCandidate[]>];
export async function discoverLicensedVehicleImages(identity:ImageIdentity,sources:readonly Source[]=[["commons",discoverCommonsCandidates],["openverse-flickr",discoverOpenverseCandidates]]){
  const candidates:CommonsCandidate[]=[],failures:string[]=[];let answered=0;
  for(const[name,discover]of sources){
    try{const found=await discover(identity);answered++;candidates.push(...found);if(candidates.some(candidate=>evaluateCommonsCandidate(identity,candidate).accepted))break;}
    catch(error){const code=error instanceof Error&&/^[a-z-]{1,60}$/.test(error.message)?error.message:"provider-unavailable";failures.push(name+":"+code);}
  }
  if(!answered&&failures.length)throw new Error("providers-unavailable");
  return {candidates,incomplete:failures.length>0,failures};
}
