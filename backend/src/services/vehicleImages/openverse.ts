import { createHash,randomUUID } from "node:crypto";
import { VehicleImageProviderState } from "../../models/VehicleImageProviderState.js";
import { VehicleImageDiscovery } from "../../models/VehicleImageDiscovery.js";
import { publicVehicleFetch,vehicleImageHosts } from "./publicFetch.js";
import { evaluateCommonsCandidate,isVehicleExteriorLabel,providerBackoffUntil,type CommonsCandidate } from "./commons.js";
import { publicSearchName,type ImageIdentity } from "./identity.js";

const agent="EV-LITE/1.0 (https://github.com/Justin-mbaso/EV-LITE; licensed automotive imagery)";
const plain=(value:unknown)=>typeof value==="string"?value.replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g," ").trim().slice(0,4000):"";
export function publicPhotoLicense(value:string):string|null{
  try{const url=new URL(value);if(url.hostname!=="creativecommons.org"||url.username||url.password||!/^\/(?:licenses\/(?:by|by-sa)\/[1-4]\.0|publicdomain\/(?:zero|mark)\/1\.0)\/?$/.test(url.pathname))return null;url.protocol="https:";return url.toString().replace(/\/$/,"");}catch{return null;}
}

async function providerGet(provider:"openverse"|"flickr",url:URL){
  const token=randomUUID(),today=new Date().toISOString().slice(0,10),deadline=Date.now()+60000;
  let acquired=false;
  while(!acquired){
    const state=await VehicleImageProviderState.findById(provider).lean();
    if(state?.blockedUntil&&Number(state.blockedUntil)>Date.now())throw new Error("provider-rate-limited");
    if(provider==="openverse"&&state?.usageDay===today&&(state.requestsToday??0)>=150){const tomorrow=new Date(today+"T00:00:00.000Z");tomorrow.setUTCDate(tomorrow.getUTCDate()+1);await VehicleImageProviderState.updateOne({_id:provider},{$max:{blockedUntil:tomorrow},$set:{lastErrorCode:"daily-budget-exhausted"}});throw new Error("provider-daily-budget-exhausted");}
    if(state&&state.usageDay!==today)await VehicleImageProviderState.updateOne({_id:provider,usageDay:state.usageDay},{$set:{usageDay:today,requestsToday:0}});
    try{acquired=Boolean(await VehicleImageProviderState.findOneAndUpdate({_id:provider,$or:[{leaseUntil:{$lte:new Date()}},{leaseUntil:{$exists:false}}]},{$set:{leaseToken:token,leaseUntil:new Date(Date.now()+30000)},$setOnInsert:{usageDay:today,requestsToday:0}},{upsert:true,new:true}));}catch(error){if((error as{code?:number}).code!==11000)throw error;}
    if(!acquired){if(Date.now()>deadline)throw new Error("provider-busy");await new Promise(resolve=>setTimeout(resolve,1000));}
  }
  try{
    await VehicleImageProviderState.updateOne({_id:provider,leaseToken:token},{$inc:{requestsToday:1},$set:{lastRequestStage:provider==="openverse"?"images.search":"photo.license"}});
    const response=await publicVehicleFetch(url,{headers:{"User-Agent":agent,accept:provider==="openverse"?"application/json":"text/html"},signal:AbortSignal.timeout(15000),redirect:"error"});
    if(response.status===429||response.status===503){await VehicleImageProviderState.updateOne({_id:provider},{$set:{blockedUntil:new Date(providerBackoffUntil(response.headers.get("retry-after"))),lastHttpStatus:response.status}});throw new Error("provider-rate-limited");}
    if(!response.ok)throw new Error("provider-unavailable");
    const text=await response.text();if(Buffer.byteLength(text)>2*1024*1024)throw new Error("provider-response-too-large");
    await VehicleImageProviderState.updateOne({_id:provider,leaseToken:token},{$set:{lastSuccessAt:new Date(),lastHttpStatus:response.status},$unset:{lastErrorCode:1}});
    return text;
  }catch(error){if(!(error instanceof Error)||error.message!=="provider-rate-limited")await VehicleImageProviderState.updateOne({_id:provider,leaseToken:token},{$set:{blockedUntil:new Date(Date.now()+3600000),lastErrorCode:"provider-unavailable"}});throw error;}
  finally{await VehicleImageProviderState.updateOne({_id:provider,leaseToken:token},{$set:{leaseUntil:new Date(Date.now()+4000)},$unset:{leaseToken:1}});}
}

export function validateOpenversePhoto(row:any,sourceHtml:string):CommonsCandidate|null{
  if(row.source!=="flickr"||row.mature||!isVehicleExteriorLabel(plain(row.title)))return null;
  const license=publicPhotoLicense(row.license_url??"");if(!license||!plain(row.creator))return null;
  let landing:URL,image:URL;
  try{landing=new URL(row.foreign_landing_url);image=new URL(row.url);}catch{return null;}
  if(landing.protocol==="http:")landing.protocol="https:";
  if(image.protocol==="http:")image.protocol="https:";
  if(landing.protocol!=="https:"||!['www.flickr.com','flickr.com'].includes(landing.hostname)||!/^\/photos\/[^/]+\/\d+\/?$/.test(landing.pathname)||landing.username||landing.password||image.protocol!=="https:"||!vehicleImageHosts.has(image.hostname)||image.username||image.password)return null;
  // Openverse is a discovery index, not a licence guarantee. Require the original
  // photo page itself to declare the same permissive licence with rel=license.
  const declared=[...sourceHtml.matchAll(/<(?:a|link)\b[^>]*>/gi)].some(match=>{
    const rel=match[0].match(/\brel=["']([^"']+)["']/i)?.[1],href=match[0].match(/\bhref=["']([^"']+)["']/i)?.[1];
    return Boolean(rel?.split(/\s+/).some(value=>value==="license"||value==="cc:license")&&href&&publicPhotoLicense(href)===license);
  });
  if(!declared)return null;
  const photoId=landing.pathname.split("/").filter(Boolean).at(-1)!;
  if(!image.pathname.split("/").at(-1)?.startsWith(photoId+"_"))return null;
  const canonical=sourceHtml.match(/<meta\b[^>]*property=["']og:url["'][^>]*content=["']([^"']*)["']/i)?.[1];
  if(!canonical)return null;
  try{const url=new URL(canonical);if(!['www.flickr.com','flickr.com'].includes(url.hostname)||url.pathname.split("/").filter(Boolean).at(-1)!==photoId)return null;}catch{return null;}
  if(!plain(sourceHtml).toLowerCase().includes(plain(row.creator).toLowerCase()))return null;
  const width=Number(row.width),height=Number(row.height);
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<640||height<360||width/height<1.05||width/height>2.8)return null;
  const title=plain(row.title),tags=Array.isArray(row.tags)?row.tags.map((tag:any)=>plain(tag.name)).filter(Boolean).join("|"):"";
  const sourceTitle=plain(sourceHtml.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["']/i)?.[1]);
  if(!sourceTitle)return null;
  return{title,description:sourceTitle,categories:tags,url:image.toString(),sourceUrl:landing.toString(),width,height,mime:/\.png(?:\?|$)/i.test(image.pathname)?"image/png":"image/jpeg",credit:plain(row.creator),license:row.license==="cc0"?"CC0":`CC ${String(row.license??"").toUpperCase()} ${plain(row.license_version)}`.trim(),licenseUrl:license,provider:"openverse-flickr"};
}

export async function discoverOpenverseCandidates(identity:ImageIdentity):Promise<CommonsCandidate[]>{
  const key="openverse:"+createHash("sha256").update(publicSearchName(identity)).digest("hex");
  const existing=await VehicleImageDiscovery.findById(key).lean();
  let rows:any[];
  if(existing&&Number(existing.expiresAt)>Date.now()&&Array.isArray(existing.data))rows=existing.data;
  else{
    const url=new URL("https://api.openverse.org/v1/images/");
    for(const[name,value]of Object.entries({q:publicSearchName(identity),license:"cc0,pdm,by,by-sa",source:"flickr",category:"photograph",mature:"false",page_size:"20"}))url.searchParams.set(name,value);
    let result:any;
    try{result=JSON.parse(await providerGet("openverse",url));if(!Array.isArray(result.results))throw new Error("Invalid source response");}
    catch(error){await VehicleImageProviderState.updateOne({_id:"openverse"},{$max:{blockedUntil:new Date(Date.now()+3600000)},$set:{lastErrorCode:"provider-unavailable"}},{upsert:true});throw error;}
    rows=result.results.slice(0,20);
    // Cache only public photo metadata, never credentials or a vehicle owner.
    rows=rows.map(row=>({source:plain(row.source),title:plain(row.title),creator:plain(row.creator),license:plain(row.license),license_version:plain(row.license_version),license_url:plain(row.license_url),foreign_landing_url:plain(row.foreign_landing_url),url:plain(row.url),width:Number(row.width),height:Number(row.height),mature:Boolean(row.mature),tags:Array.isArray(row.tags)?row.tags.slice(0,20).map((tag:any)=>({name:plain(tag.name).slice(0,100)})):[]}));
    await VehicleImageDiscovery.updateOne({_id:key},{$set:{data:rows,expiresAt:new Date(Date.now()+86400000)}},{upsert:true});
  }
  const candidates:CommonsCandidate[]=[];
  for(const row of rows){
    if(candidates.length>=3)break;
    // Reject plainly unrelated identities before making original-page requests.
    const provisional={title:plain(row.title),description:plain(row.title),categories:(row.tags??[]).map((tag:any)=>plain(tag.name)).join("|"),url:"",sourceUrl:"",width:0,height:0,mime:"",credit:"",license:"",licenseUrl:""};
    if(!evaluateCommonsCandidate(identity,provisional).accepted)continue;
    let landing:URL;try{landing=new URL(row.foreign_landing_url);if(landing.protocol==="http:")landing.protocol="https:";if(landing.protocol!=="https:"||!['www.flickr.com','flickr.com'].includes(landing.hostname)||!/^\/photos\/[^/]+\/\d+\/?$/.test(landing.pathname))continue;}catch{continue;}
    const html=await providerGet("flickr",landing),candidate=validateOpenversePhoto(row,html);
    if(candidate&&evaluateCommonsCandidate(identity,candidate).accepted&&evaluateCommonsCandidate(identity,{...candidate,title:candidate.description,categories:""}).accepted)candidates.push(candidate);
  }
  return candidates;
}
