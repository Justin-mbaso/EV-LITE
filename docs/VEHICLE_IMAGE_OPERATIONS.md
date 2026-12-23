# Licensed vehicle-image operations

The original requested catalogue/profile inventory contained **853 distinct configurations**
across 262 public make/model identities (260 supported catalogue models). The last
completed live isolated audit on 22 December 2026 approved **28 configurations**:

| Classification | Configurations |
|---|---:|
| Exact year and matching source-labelled configuration | 3 |
| Exact year, representative model image; exact trim not established | 23 |
| Compatible/owner-reviewed model-generation image | 2 |
| Unresolved | 825 |

After live QA added one untrimmed public identity, the combined saved-profile and
catalogue inventory is **854 identities / 29 covered configurations** (3 exact,
24 representative-year, 2 generation-compatible, 825 unresolved). The extra
identity reuses an existing reviewed BYD static photo; it is **not a new photo or
an improvement in the original 853-target coverage**. The full CSV marks
`originalTarget` explicitly. The final read-only audit counted 32 saved profiles.

This is **not 100% coverage**. Every configuration is inventoried; not every one
has completed a successful provider search. The full checkpointed batch evaluated
45 eligible identities, followed by one more on resumption, before provider
failures/backoff stopped further safe processing. Earlier approved records are
reused. Missing photos retain a minimal honest fallback, never another model.

## Resolution and provenance

1. Existing reviewed EV-LITE static assets, including identity/trim restrictions.
2. Catalogue-referenced Commons files, independently checked against source data.
3. Commons/Wikidata model/generation evidence and ranked exact-year discovery.
4. Anonymous Openverse discovery of Flickr photos, followed by independent checks
   of the original Flickr page, licence, photographer, photo identity, public
   vehicle label, exterior framing and sufficient dimensions.

No image is selected solely by search order. Trim/body-style mismatches are
rejected. Capture dates are not model years. Regional names and make aliases are
normalized before cache lookup. All provider queries contain public make/model
identity only; no VIN, owner identifier, authentication header or personal data.
The same resolver is used by recognition, saved vehicles, Vehicle, More cars and
the switcher. Saved existing vehicles can resolve without re-registration.

Accepted licences are CC0/public domain and supported CC BY/BY-SA licences.
Attribution, licence URL, original source, verification evidence, match category,
content hash and transformation description are retained. Original-image licence
conditions still apply to redistributed derivatives. Model-reference labels do
not claim an exact trim or manufacturer verification.

Manufacturer press assets were evaluated, but no general in-app redistribution
grant was established. For example, [Tesla's gallery](https://www.tesla.com/en_ie/tesla-gallery)
restricts use to editorial/news contexts. Such assets are **not automatically
ingested**. A future source needs a recorded grant compatible with this application.
Openverse is an index, not independent proof of licence:
[API terms/guidance](https://api.openverse.org/v1/),
[Flickr licence guidance](https://www.flickrhelp.com/hc/en-us/articles/40048459562388-Copyright-Licenses-on-Flickr).

## Resumable isolated commands

Run from the canonical repository. The wrapper selects the existing private
isolated configuration, verifies `evliter_dev` plus a real ping before metadata
writes and never falls back to the original database.

```powershell
npm.cmd run images:enrich -- --audit --report ../.local/vehicle-image-coverage.json
npm.cmd run images:enrich -- --storage filesystem --report ../.local/vehicle-image-coverage.json
# Only when the bounded isolated DNS diagnostic justifies it:
npm.cmd run images:enrich -- --dns-fallback --storage filesystem --report ../.local/vehicle-image-coverage.json
npm.cmd run images:worker -- --limit 10
```

The command inventories all supported models and saved public identities. Leases,
deterministic keys, query caches, policy versions, negative caches and provider
backoff permit resumption. Commons busy/rate responses and `Retry-After` are
honoured; failed in-memory searches can recover later. Openverse uses conservative
four-second spacing and a 150-request daily cap. Failed lookups are not hammered
on refresh. The report includes each provider's status, daily usage when relevant,
per-configuration reasons and per-model coverage. Do not reset provider blocks or
negative caches to force apparent progress. In this session Openverse returned
HTTP 429 and a backoff until 23 December 2026 at 18:23 UTC; Commons also returned
`cirrussearch-too-busy-error` in HTTP 200 responses. Neither signal was bypassed.

One fresh connection attempt encountered a sanitized TypeError at the driver
connection stage. Bounded system/public SRV and TXT probes subsequently both
returned structurally valid records; the process-local fallback connected and
pinged `evliter_dev`. This does not establish a persistent DNS/Atlas root cause.
No credentials, cluster hosts, database settings or TLS verification were changed.

## Deployment persistence and capacity blocker

Optimized new assets preserve aspect ratio and the entire photograph, fit within
1600×1200, strip EXIF/GPS, use WebP quality 84 and are content-hash deduplicated.
Development filesystem storage persists on this machine, **not across deployments**.
Five reviewed licensed static files are packaged as application assets.

Production dynamic images use the prepared MongoDB asset store. The owner has not
confirmed additional storage capacity, so **no binary images were uploaded and no
asset migration was executed**. `VEHICLE_IMAGE_STORAGE_MAX_BYTES` must remain unset
until capacity is approved. Serverless mode will not silently use temporary disk
or pretend unmigrated local files are available. See [deployment instructions](DEPLOYMENT.md)
for explicit migration, conservative quota reservations and the finite external
worker. Existing vehicle/user records are not rewritten by enrichment or migration.

The old unused paid image-generation function was removed after call-site review.
Existing generated assets/recognition history were preserved; they are not proof
of licensed exact-model imagery and are not bundled as durable serverless assets.

## Remaining acceptance

Reliable provider availability, source review for unresolved generations, confirmed
storage capacity, an approved worker runner and an actual Vercel preview remain
necessary. Fixture tests establish matching/retry/UI behaviour; they do not prove
live provider coverage, durable production storage or exact-trim identification.
