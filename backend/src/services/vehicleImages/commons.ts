import { canonicalImageIdentity, compact, publicSearchName, type ImageIdentity } from "./identity.js";
import { publicVehicleFetch, vehicleImageHosts } from "./publicFetch.js";
import { randomUUID } from "node:crypto";
import { VehicleImageProviderState } from "../../models/VehicleImageProviderState.js";

export interface CommonsCandidate {
  title: string; url: string; sourceUrl: string; width: number; height: number; mime: string;
  description: string; categories: string; credit: string; license: string; licenseUrl: string;
  identityAliases?: string[]; identityEntity?: string;
  provider?: "commons" | "openverse-flickr" | "manufacturer";
}
export const isVehicleExteriorLabel = (label: string) => !/\b(interior|cockpit|dashboard|instrument panel|steering wheel|engine bay|battery pack|wheel detail|badge|logo|diagram|illustration|rendering|screenshot|collage|comparison|generative|midjourney|dall.e|ai[ -]generated|computer[ -]generated|3d[ -]render|cgi)\b/i.test(label);
const plain = (value: unknown) => typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim().slice(0, 4000) : "";
let nextRequestAt = 0;
let chain: Promise<unknown> = Promise.resolve();
export function providerBackoffUntil(value: string | null, now = Date.now()) {
  const seconds = value?.trim() ? Number(value) : NaN;
  const deadline = Number.isFinite(seconds) ? now + Math.max(0, seconds) * 1000 : value ? Date.parse(value) : NaN;
  return Math.max(now + 60000, Number.isFinite(deadline) ? deadline : 0);
}
export async function commonsRequest(parameters: Record<string, string>, project: "commons" | "wikidata" = "commons"): Promise<any> {
  const task = chain.catch(() => undefined).then(async () => {
    const token = randomUUID();
    const deadline = Date.now() + 60000;
    let acquired = false;
    while (!acquired) {
      const state = await VehicleImageProviderState.findById("commons").lean();
      if (state?.blockedUntil && Number(state.blockedUntil) > Date.now()) throw new Error("provider-rate-limited");
      try {
        acquired = Boolean(await VehicleImageProviderState.findOneAndUpdate({ _id: "commons", $or: [{ leaseUntil: { $lte: new Date() } }, { leaseUntil: { $exists: false } }] }, { $set: { leaseToken: token, leaseUntil: new Date(Date.now() + 30000) } }, { upsert: true, new: true }));
      } catch (error) { if ((error as { code?: number }).code !== 11000) throw error; }
      if (!acquired) { if (Date.now() > deadline) throw new Error("provider-busy"); await new Promise(resolve => setTimeout(resolve, 1000)); }
    }
    try {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, nextRequestAt - Date.now())));
    nextRequestAt = Date.now() + 1250;
    const url = new URL(project === "commons" ? "https://commons.wikimedia.org/w/api.php" : "https://www.wikidata.org/w/api.php");
    for (const [key, value] of Object.entries({ action: "query", format: "json", formatversion: "2", maxlag: "5", ...parameters })) url.searchParams.set(key, value);
    await VehicleImageProviderState.updateOne({ _id: "commons", leaseToken: token }, { $set: { lastRequestStage: `${project}.${parameters.generator ?? parameters.list ?? parameters.prop ?? parameters.action ?? "query"}` } });
    const response = await publicVehicleFetch(url, { headers: { "User-Agent": "EV-LITE/1.0 (https://github.com/Justin-mbaso/EV-LITE; licensed automotive imagery)", accept: "application/json" }, signal: AbortSignal.timeout(15000), redirect: "error" });
    if (response.status === 429 || response.status === 503) {
      nextRequestAt = providerBackoffUntil(response.headers.get("retry-after"));
      await VehicleImageProviderState.updateOne({ _id: "commons" }, { $set: { blockedUntil: new Date(nextRequestAt), lastHttpStatus: response.status } });
      throw new Error("provider-rate-limited");
    }
    if (!response.ok) { await VehicleImageProviderState.updateOne({ _id: "commons" }, { $set: { lastHttpStatus: response.status } }); throw new Error("provider-unavailable"); }
    const body = await response.text();
    if (Buffer.byteLength(body) > 2 * 1024 * 1024) throw new Error("provider-response-too-large");
    const data = JSON.parse(body);
    if (data.error) {
      const code = typeof data.error.code === "string" && /^[a-z0-9_-]{1,64}$/i.test(data.error.code) ? data.error.code : "unknown";
      const limited = code === "maxlag" || /ratelimit|too-busy/.test(code);
      await VehicleImageProviderState.updateOne({ _id: "commons" }, { $set: { lastErrorCode: code, ...(limited ? { blockedUntil: new Date(providerBackoffUntil(response.headers.get("retry-after"))) } : {}) } });
      throw new Error(limited ? "provider-rate-limited" : "provider-unavailable");
    }
    await VehicleImageProviderState.updateOne({ _id: "commons", leaseToken: token }, { $set: { lastSuccessAt: new Date(), lastHttpStatus: response.status }, $unset: { lastErrorCode: 1 } });
    return data;
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "provider-rate-limited") {
        // A transport/invalid-response failure affects every identity. Pause the
        // shared provider instead of repeating the same failure for each model.
        await VehicleImageProviderState.updateOne({ _id: "commons", leaseToken: token }, { $set: { blockedUntil: new Date(Date.now() + 60000) } });
      }
      throw error;
    } finally { await VehicleImageProviderState.updateOne({ _id: "commons", leaseToken: token }, { $set: { leaseUntil: new Date(Date.now() + 1500) }, $unset: { leaseToken: 1 } }); }
  });
  chain = task;
  return task;
}
export function parseCommonsPage(page: any): CommonsCandidate | null {
  const info = page.imageinfo?.[0], metadata = info?.extmetadata;
  if (!info || !metadata) return null;
  const value = (key: string) => plain(metadata[key]?.value);
  if (!isVehicleExteriorLabel(`${page.title} ${value("Categories")} ${value("ImageDescription")}`)) return null;
  let licenseUrl: URL;
  try { licenseUrl = new URL(value("LicenseUrl")); } catch { return null; }
  if (licenseUrl.hostname !== "creativecommons.org" || !/^\/((licenses\/(by|by-sa)\/[1-4]\.0)|(publicdomain\/(zero|mark)\/1\.0))(\/|$)/.test(licenseUrl.pathname)) return null;
  licenseUrl.protocol = "https:";
  const license = value("LicenseShortName"), credit = value("Artist");
  if (!license || !credit || value("Restrictions") || !["image/jpeg", "image/png", "image/webp"].includes(info.mime) || info.width < 640 || info.height < 360 || info.width / info.height < 1.05 || info.width / info.height > 2.8) return null;
  const thumbnail = info.width > 1600 && info.thumburl && Number.isFinite(info.thumbwidth) && Number.isFinite(info.thumbheight);
  const url = thumbnail ? info.thumburl : info.url;
  const width = thumbnail ? info.thumbwidth : info.width, height = thumbnail ? info.thumbheight : info.height;
  if (width < 640 || height < 360 || width / height < 1.05 || width / height > 2.8) return null;
  try { const remote = new URL(url); if (remote.protocol !== "https:" || !vehicleImageHosts.has(remote.hostname) || remote.username || remote.password) return null; } catch { return null; }
  try { const source = new URL(info.descriptionurl); if (source.protocol !== "https:" || source.hostname !== "commons.wikimedia.org" || !source.pathname.startsWith("/wiki/File:") || source.username || source.password) return null; } catch { return null; }
  return { title: page.title, url, sourceUrl: info.descriptionurl, width, height, mime: thumbnail ? info.thumbmime ?? info.mime : info.mime, description: value("ImageDescription"), categories: value("Categories"), credit, license, licenseUrl: licenseUrl.toString() };
}
const namePattern = (value:string) => value.normalize("NFKC").replace(/(\p{L})(\p{N})|(\p{N})(\p{L})/gu, "$1$3 $2$4").split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("[^\\p{L}\\p{N}]*");
const wordPattern = (value: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${namePattern(value)}(?=$|[^\\p{L}\\p{N}])`, "iu");
export function evaluateCommonsCandidate(input: ImageIdentity, candidate: CommonsCandidate, ownerReviewedGeneration = false) {
  const identity = canonicalImageIdentity(input);
  const label = `${candidate.title.replace(/^File:/, "")} ${candidate.description}`;
  const bodyNames: Record<string,string> = { touring:"wagon",estate:"wagon",wagon:"wagon",avant:"wagon",tourer:"wagon",sportback:"fastback",fastback:"fastback",cabriolet:"convertible",convertible:"convertible",roadster:"convertible" };
  const bodies = (value:string) => [...value.matchAll(/\b(touring|sportback|fastback|cabriolet|convertible|roadster|estate|wagon|avant|tourer)\b/gi)].map(match=>bodyNames[match[0]!.toLowerCase()]);
  const requestedBodies = new Set(bodies(`${identity.model} ${identity.trim ?? ""}`));
  if (!ownerReviewedGeneration && bodies(label).some(body=>!requestedBodies.has(body))) return { accepted: false, reason: "body-variant-needs-review", score: 0 };
  const categories = candidate.categories;
  const makeNames = identity.make === "MG Motor" ? ["MG", "MG Motor"] : identity.make === "Mercedes-Benz" ? ["Mercedes", "Mercedes-Benz"] : [identity.make];
  const aliases = candidate.identityAliases ?? [];
  const linkedIdentity = Boolean(candidate.identityEntity && aliases.some(alias => wordPattern(alias).test(label)));
  const makeMatches = linkedIdentity || makeNames.some(make => wordPattern(make).test(label) || wordPattern(make).test(categories) || compact(identity.model).startsWith(compact(make)) && wordPattern(identity.model).test(label));
  const modelMatches = wordPattern(identity.model).test(label) || aliases.some(alias => wordPattern(alias).test(label));
  const corroborated = wordPattern(identity.model).test(categories) || wordPattern(identity.model).test(candidate.description) || aliases.some(alias => wordPattern(alias).test(categories) || wordPattern(alias).test(candidate.description));
  if (!makeMatches || !modelMatches || !corroborated) return { accepted: false, reason: "identity-not-corroborated", score: 0 };
  // Capture/upload dates are deliberately excluded: neither proves a model year.
  const publicNames=[...makeNames,identity.model,...aliases].map(namePattern).filter(Boolean).join("|");
  const yearLabel = new RegExp(`(?:^|[^0-9])${identity.year}(?:[ _-]+|款)(?:${publicNames})(?=$|[^\\p{L}])`, "iu").test(label) || new RegExp(`model[ -]?year[: ]+${identity.year}`, "i").test(label);
  const generationLabels = [candidate.title, ...categories.split("|")].filter(label => wordPattern(identity.model).test(label)).join(" ");
  const ranges = [...generationLabels.matchAll(/\b((?:19|20)\d{2})\s*[–—-]\s*((?:19|20)\d{2})\b/g)];
  const generation = ranges.some(match => Number(match[1]) <= identity.year && Number(match[2]) >= identity.year && Number(match[2]) - Number(match[1]) <= 15);
  if (!yearLabel && !generation && !ownerReviewedGeneration) return { accepted: false, reason: "year-or-generation-needs-review", score: 0 };
  const trimMatch = Boolean(identity.trim && wordPattern(identity.trim).test(label));
  const match = ownerReviewedGeneration ? "owner-reviewed-generation" as const : yearLabel ? "exact-year" as const : "model-generation" as const;
  return { accepted: true, reason: "validated", match, modelReference: !yearLabel || !trimMatch, evidence: ["make/model corroborated by file metadata", ...(candidate.identityEntity ? [`Public identity aliases: https://www.wikidata.org/wiki/${candidate.identityEntity}`] : []), ...(ownerReviewedGeneration ? ["generation reviewed against owner-supplied public reference"] : yearLabel ? ["vehicle year identified in file title/description"] : ["explicit source generation interval matches"]), "licence URL, attribution, dimensions and MIME validated"], score: (yearLabel ? 100 : 60) + (trimMatch ? 30 : 0) + (/front|three.quarter|3.?4/i.test(candidate.title) ? 12 : 0) + Math.min(20, candidate.width / 150) };
}
const infoParameters = { prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1600", iiextmetadatafilter: "ImageDescription|Categories|Artist|LicenseShortName|LicenseUrl|Restrictions" };
const searches = new Map<string, { expiresAt: number; value: Promise<CommonsCandidate[]> }>();
export async function discoverCommonsCandidates(identity: ImageIdentity): Promise<CommonsCandidate[]> {
  const query = `"${publicSearchName(identity)}" ${identity.year} filetype:bitmap`;
  if (!searches.has(query) || searches.get(query)!.expiresAt < Date.now()) {
    const value=(async () => {
    const provider = await import("./wikidata.js");
    const category = await provider.discoverNamedCommonsCategory(identity);
    if (category.some(candidate => evaluateCommonsCandidate(identity,candidate).accepted)) return category;
    const structured = await provider.discoverStructuredVehicleImages(identity);
    if (structured.some(candidate=>evaluateCommonsCandidate(identity,candidate).accepted)) return structured;
    const data = await commonsRequest({ ...infoParameters, generator: "search", gsrnamespace: "6", gsrlimit: "8", gsrsearch: query });
    return [...category,...structured,...(data.query?.pages ?? []).map(parseCommonsPage).filter((value: CommonsCandidate | null): value is CommonsCandidate => value !== null)];
    })();
    searches.set(query,{expiresAt:Date.now()+3600000,value});
    void value.catch(()=>{if(searches.get(query)?.value===value)searches.delete(query)});
  }
  return searches.get(query)!.value;
}
export async function commonsFile(title: string): Promise<CommonsCandidate | null> {
  if (!/^File:[^\r\n<>]{1,240}\.(jpg|jpeg|png|webp)$/i.test(title)) throw new Error("invalid-source-file");
  const data = await commonsRequest({ ...infoParameters, titles: title });
  return (data.query?.pages ?? []).map(parseCommonsPage).find(Boolean) ?? null;
}
