import https from "node:https";
import dns from "node:dns";
import type { LookupFunction } from "node:net";

export const vehicleImageHosts = new Set(["upload.wikimedia.org", "thumb.wikimedia.org", "live.staticflickr.com"]);
const hosts = new Set(["commons.wikimedia.org", ...vehicleImageHosts, "www.wikidata.org", "api.openverse.org", "www.flickr.com", "flickr.com", "github.com", "api.github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com", "raw.githubusercontent.com"]);
const resolver = new dns.promises.Resolver({ timeout: 2500, tries: 1 });
resolver.setServers(["1.1.1.1", "8.8.8.8"]);
const lookup: LookupFunction = (host, options, callback) => {
  let settled = false, fallingBack = false;
  const finish: typeof callback = (error, address, family) => { if (!settled) { settled = true; clearTimeout(timer); callback(error, address, family); } };
  const fallback = () => {
    if (settled || fallingBack) return;
    fallingBack = true;
    void resolver.resolve4(host).then(addresses => {
      const first = addresses[0]; if (!first) throw new Error("Public provider DNS unavailable");
      if (options.all) finish(null, addresses.map(address => ({ address, family: 4 })));
      else finish(null, first, 4);
    }).catch(() => finish(Object.assign(new Error("Public provider DNS unavailable"), { code: "ENOTFOUND" }), "", 4));
  };
  const timer = setTimeout(fallback, 1200);
  dns.lookup(host, options, (error, address, family) => {
    if (!error) { finish(null, address, family); return; }
    if (!hosts.has(host) || !["ENOTFOUND", "EAI_AGAIN", "ENODATA"].includes(error.code ?? "")) { finish(error, "", 4); return; }
    fallback();
  });
};

// Only approved public providers, GET, bounded bodies and certificate-validated HTTPS.
// DNS fallback preserves the original hostname/SNI and does not change machine DNS or TLS.
export const publicVehicleFetch: typeof fetch = async (input, init = {}) => {
  const initial = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (init.method && init.method !== "GET") throw new Error("Public provider requires GET");
  if (new Headers(init.headers).has("authorization")) throw new Error("Public image requests must not contain credentials");
  async function request(url: URL, redirects: number): Promise<Response> {
    if (url.protocol !== "https:" || !hosts.has(url.hostname) || url.username || url.password || redirects > 4) throw new Error("Unapproved public provider");
    return new Promise((resolve, reject) => {
      const headers = Object.fromEntries(new Headers(init.headers));
      const req = https.get(url, { lookup, signal: init.signal ?? undefined, headers: { ...headers, "accept-encoding": "identity" }, timeout: 20000 }, res => {
        if (res.statusCode && [301,302,303,307,308].includes(res.statusCode) && res.headers.location) { res.resume(); void request(new URL(res.headers.location, url), redirects + 1).then(resolve, reject); return; }
        const chunks: Buffer[] = []; let length = 0;
        res.on("data", (chunk: Buffer) => { length += chunk.length; if (length > 8 * 1024 * 1024) { req.destroy(new Error("Public response too large")); return; } chunks.push(chunk); });
        res.on("error", reject);
        res.on("end", () => {
          const responseHeaders = new Headers();
          for (const [name, value] of Object.entries(res.headers)) if (value !== undefined) responseHeaders.set(name, Array.isArray(value) ? value.join(", ") : value);
          resolve(new Response(Buffer.concat(chunks), { status: res.statusCode ?? 502, headers: responseHeaders }));
        });
      });
      req.on("timeout", () => req.destroy(new Error("Public provider deadline")));
      req.on("error", reject);
    });
  }
  return request(initial, 0);
};
