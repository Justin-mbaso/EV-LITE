import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(fileURLToPath(new URL("..",import.meta.url))), publicRoot=resolve(root,"frontend/public");
const assets=JSON.parse(readFileSync(resolve(publicRoot,"vehicles/IMAGE_CREDITS.json"),"utf8"));
const manifest=assets.map(asset=>{
  if(!asset.url.startsWith("/vehicles/"))throw Error("Only reviewed static vehicle assets are supported");
  const file=resolve(publicRoot,"."+asset.url);if(relative(publicRoot,file).startsWith(".."))throw Error("Asset path rejected");
  if(!asset.credit||!asset.licenseUrl?.startsWith("https://creativecommons.org/")||!asset.sourceUrl?.startsWith("https://commons.wikimedia.org/wiki/File:"))throw Error("Reviewed attribution is required");
  return {...asset,contentHash:createHash("sha256").update(readFileSync(file)).digest("hex")};
});
writeFileSync(resolve(root,"backend/src/data/vehicleImageAssets.json"),JSON.stringify(manifest,null,2)+"\n");
console.log(`Synchronized ${manifest.length} reviewed static-asset metadata entries; no photos or credentials copied.`);
