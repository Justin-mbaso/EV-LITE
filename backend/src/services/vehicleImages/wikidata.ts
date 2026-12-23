import { commonsRequest, parseCommonsPage, isVehicleExteriorLabel, type CommonsCandidate } from "./commons.js";
import { compact, publicSearchName, type ImageIdentity } from "./identity.js";

const cache = new Map<string, { until: number; value: Promise<any> }>();
function cached(key: string, request: () => Promise<any>) {
  if (!cache.has(key) || cache.get(key)!.until < Date.now()) {
    const value=request();cache.set(key,{until:Date.now()+3600000,value});
    void value.catch(()=>{if(cache.get(key)?.value===value)cache.delete(key)});
  }
  return cache.get(key)!.value;
}

async function categoryFiles(category: string, identity: ImageIdentity): Promise<string[]> {
  const members = await cached("category:" + category, () => commonsRequest({ list: "categorymembers", cmtitle: "Category:" + category, cmtype: "file|subcat", cmlimit: "500" }));
  const files: string[] = (members.query?.categorymembers ?? []).filter((item: { ns:number }) => item.ns === 6).map((item: {title:string}) => item.title);
  const subcategories = (members.query?.categorymembers ?? []).filter((item: { ns: number; title: string }) => item.ns === 14 && (item.title.includes(String(identity.year)) || compact(item.title).includes(compact(publicSearchName(identity)))) && (!/touring|sportback|cabriolet|convertible|roadster|estate|wagon/i.test(item.title) || /touring|sportback|cabriolet|convertible|roadster|estate|wagon/i.test(identity.model+" "+(identity.trim??"")))).sort((a: {title:string},b: {title:string}) => Number(b.title.includes(String(identity.year))) - Number(a.title.includes(String(identity.year))) || a.title.localeCompare(b.title)).slice(0,3);
  for (const sub of subcategories) {
    const child = await cached("category:" + sub.title, () => commonsRequest({list:"categorymembers",cmtitle:sub.title,cmtype:"file",cmlimit:"200"}));
    files.push(...(child.query?.categorymembers ?? []).map((item:{title:string})=>item.title));
  }
  return files;
}
async function fileMetadata(filenames: string[], identity: ImageIdentity): Promise<CommonsCandidate[]> {
  const score = (title: string) => (title.includes(String(identity.year)) ? 100 : 0) + (/front|3.?4|three.quarter/i.test(title) ? 20 : 0);
  const shortlisted = [...new Set(filenames)].filter(title => /^File:.+\.(jpe?g|png|webp)$/i.test(title) && isVehicleExteriorLabel(title)).sort((a,b)=>score(b)-score(a)||a.localeCompare(b)).slice(0,8);
  if (!shortlisted.length) return [];
  const files = await cached("files:"+shortlisted.join("|"),()=>commonsRequest({prop:"imageinfo",titles:shortlisted.join("|"),iiprop:"url|size|mime|extmetadata",iiurlwidth:"1600",iiextmetadatafilter:"ImageDescription|Categories|Artist|LicenseShortName|LicenseUrl|Restrictions"}));
  return (files.query?.pages ?? []).flatMap((page:unknown)=>{const candidate=parseCommonsPage(page);return candidate?[candidate]:[]});
}

// Exact public category lookup does not rely on a search-result ranking or the
// overloaded full-text search service. The same provider lease/backoff still applies.
export async function discoverNamedCommonsCategory(identity: ImageIdentity): Promise<CommonsCandidate[]> {
  return fileMetadata(await categoryFiles(publicSearchName(identity),identity),identity);
}

// Wikidata supplies public identity aliases and links. It never supplies the image licence:
// each file must independently pass Commons' licence/attribution/quality validation.
export async function discoverStructuredVehicleImages(identity: ImageIdentity): Promise<CommonsCandidate[]> {
  const search = await cached("search:" + publicSearchName(identity), () => commonsRequest({ action: "wbsearchentities", search: publicSearchName(identity), language: "en", uselang: "en", type: "item", limit: "5" }, "wikidata"));
  const ids = (search.search ?? []).map((item: { id: string }) => item.id).filter((id: string) => /^Q\d+$/.test(id));
  if (!ids.length) return [];
  const data = await cached("entity:" + ids.join("|"), () => commonsRequest({ action: "wbgetentities", ids: ids.join("|"), props: "labels|aliases|descriptions|claims", languages: "en|zh|de|fr" }, "wikidata"));
  const expected = new Set([compact(publicSearchName(identity)), compact(identity.make + " " + identity.model)]);
  const matches = Object.values(data.entities ?? {}).filter((raw: any) => {
    if (raw.missing || /disambiguation|concept car|video game/i.test(raw.descriptions?.en?.value ?? "") || raw.claims?.P31?.some((claim: any) => claim.mainsnak?.datavalue?.value?.id === "Q5")) return false;
    const names = [...Object.values(raw.labels ?? {}).map((value: any) => value.value), ...Object.values(raw.aliases ?? {}).flatMap((values: any) => values.map((value: any) => value.value))];
    return names.some(name => expected.has(compact(name)));
  }) as any[];
  // Ambiguous public entities must not be silently selected by search order.
  if (matches.length !== 1) return [];
  const entity = matches[0];
  const aliases: string[] = [...Object.values(entity.labels ?? {}).map((value: any) => value.value), ...Object.values(entity.aliases ?? {}).flatMap((values: any) => values.map((value: any) => value.value))];
  const filenames: string[] = (entity.claims?.P18 ?? []).flatMap((claim: any) => typeof claim.mainsnak?.datavalue?.value === "string" ? ["File:" + claim.mainsnak.datavalue.value] : []);
  const category = entity.claims?.P373?.[0]?.mainsnak?.datavalue?.value;
  if (typeof category === "string") {
    const members = await cached("category:" + category, () => commonsRequest({ list: "categorymembers", cmtitle: "Category:" + category, cmtype: "file|subcat", cmlimit: "500" }));
    filenames.push(...(members.query?.categorymembers ?? []).filter((item: { ns: number }) => item.ns === 6).map((item: { title: string }) => item.title));
    const subcategories = (members.query?.categorymembers ?? []).filter((item: { ns: number; title: string }) => item.ns === 14 && (item.title.includes(String(identity.year)) || compact(item.title).includes(compact(publicSearchName(identity)))) && (!/touring|sportback|cabriolet|convertible|roadster|estate|wagon/i.test(item.title) || /touring|sportback|cabriolet|convertible|roadster|estate|wagon/i.test(identity.model+" "+(identity.trim??"")))).sort((a: { title:string }, b: {title:string}) => Number(b.title.includes(String(identity.year))) - Number(a.title.includes(String(identity.year))) || a.title.localeCompare(b.title)).slice(0, 3);
    for (const sub of subcategories) {
      const child = await cached("category:" + sub.title, () => commonsRequest({ list: "categorymembers", cmtitle: sub.title, cmtype: "file", cmlimit: "200" }));
      filenames.push(...(child.query?.categorymembers ?? []).map((item: { title: string }) => item.title));
    }
  }
  const score = (title: string) => (title.includes(String(identity.year)) ? 100 : 0) + (/front|3.?4|three.quarter/i.test(title) ? 20 : 0);
  const shortlisted = [...new Set(filenames)].filter(title => /^File:.+\.(jpe?g|png|webp)$/i.test(title) && isVehicleExteriorLabel(title)).sort((a, b) => score(b) - score(a) || a.localeCompare(b)).slice(0, 8);
  if (!shortlisted.length) return [];
  const files = await commonsRequest({ prop: "imageinfo", titles: shortlisted.join("|"), iiprop: "url|size|mime|extmetadata", iiurlwidth: "1600", iiextmetadatafilter: "ImageDescription|Categories|Artist|LicenseShortName|LicenseUrl|Restrictions" });
  return (files.query?.pages ?? []).flatMap((page: unknown) => { const candidate = parseCommonsPage(page); return candidate ? [{ ...candidate, identityAliases: aliases, identityEntity: entity.id }] : []; });
}
