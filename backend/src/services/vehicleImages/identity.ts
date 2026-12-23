import { createHash } from "node:crypto";
import { z } from "zod";

const publicName = z.string().trim().min(1).max(100).refine(value => !/@|https?:|[<>\r\n]/i.test(value) && !/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(value), "Use public vehicle identity only");
export const imageIdentitySchema = z.object({ make: publicName, model: publicName, year: z.coerce.number().int().min(1886).max(new Date().getFullYear() + 1), trim: publicName.optional() }).strict();
export type ImageIdentity = z.infer<typeof imageIdentitySchema>;
export const compact = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const makeAliases: Record<string, string> = { mg: "MG Motor", mgmotor: "MG Motor", vw: "Volkswagen", mercedes: "Mercedes-Benz", mercedesbenz: "Mercedes-Benz", fangchengbao: "Fangchengbao", "方程豹": "Fangchengbao" };
export function canonicalImageIdentity(value: ImageIdentity): ImageIdentity {
  const parsed = imageIdentitySchema.parse({ make: value.make, model: value.model, year: value.year, ...(value.trim?.trim() ? { trim: value.trim } : {}) });
  const make = makeAliases[compact(parsed.make)] ?? parsed.make;
  const model = compact(make) === "geely" && ["ex2", "xingyuan", "星愿"].includes(compact(parsed.model)) ? "EX2" : compact(make) === "fangchengbao" && ["bao5", "豹5"].includes(compact(parsed.model)) ? "Bao 5" : parsed.model;
  return { ...parsed, make, model };
}
export function imageIdentityKey(value: ImageIdentity): string {
  const identity = canonicalImageIdentity(value);
  return createHash("sha256").update([compact(identity.make), compact(identity.model), identity.year, compact(identity.trim ?? "")].join("|")).digest("hex");
}
export function publicSearchName(identity: ImageIdentity): string {
  const make = identity.make === "MG Motor" ? "MG" : identity.make;
  return (compact(identity.model).startsWith(compact(make)) ? identity.model : `${make} ${identity.model}`).replace(/[^\p{L}\p{N} .-]/gu, " ").trim();
}
