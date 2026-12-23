# Nigerian station source review — 22 December 2026

All 22 inherited curated listings were reviewed. The additional Awolowo address
remains held pending its relationship to Jara Mall. The registry has **22 real-scope listings, one stored site
coordinate, zero verified charger entrances, zero demonstrations and no duplicate
IDs**. These counts do not mean 22 operational, accessible or live-connected sites.
Sources retain their own publication dates. A source check is not a physical visit.

| Registry location | Evidence reviewed and remaining uncertainty |
|---|---|
| Qoray Adeola Odeku, 300 Adeola Odeku Street | Current operator FAQ lists address; inherited operator-published hardware/tariff retained, not live verified. |
| Qoray Marina, 20 Marina Road | Current FAQ confirms address. Published hardware/tariff remain source claims. |
| Qoray Sheraton, 30 Mobolaji Bank Anthony Way | FAQ plus BusinessDay 18 July 2025 describe main-car-park AC/DC charging and public access. No entrance pin inferred. |
| Qoray Ilupeju, 235 Ikorodu Road / H948+6HF | FAQ lists plus code. Existing coordinate remains site-level, not entrance-level or a field visit. |
| Qoray Marriott, Joel Ogunnaike Street | FAQ names 22 Joel Ogunnaike; hotel charging also independently reported. Existing Car Park B2 claim preserved. |
| Qoray Yaba, 260/262 Herbert Macaulay Way | Current FAQ names address. No new coordinate/hardware claim. |
| Qoray Opebi, 2 Opebi Road | Current FAQ names address. No entrance verification. |
| Qoray Ikoyi, 12 Bourdillon Road | Current FAQ names address. No entrance verification. |
| Qoray Jara Mall, 22 Simbiat Abiola Way | Inherited operator social source; not corroborated by current FAQ. Retained unverified, not promoted or removed on absence alone. |
| Qoray Federal Palace, 6–8 Ahmadu Bello Way | Inherited operator social references and independent listings; not in current FAQ. Current access/hardware unconfirmed. |
| Possible EVS / Wuse II, 7 Hombori | Operator page confirms open-access depot charging and this contact address, but does **not** establish they are the same location. Do not assign depot-wide 180 kW, 80 ports or 24-hour availability to this address. |
| Bankrol Camel EV, Plot 740 Unity Road | Cawin partner listing corroborates address; Bankrol's own public company posts advertise charging. Connectors/power/entrance unresolved. |
| JEMAG, Jabi Lake Mall | Inherited operator/host sources plus independent directories support site. Conflicting directory hours/prices are not promoted. Current operator-site fetch unavailable in this session. |
| LumenCharge, Lagos | Official site confirms services and Maryland headquarters. It does not establish the claimed public Lekki charging destination. Keep broad/unresolved; do not convert HQ to a charger. |
| AOEV, Redemption Resort / Diligence Road | Directory research lead only; no new operator confirmation. No fabricated hardware or pin. |
| AMP, Wumego Crescent | Independent listing supports address, explicitly leaves hardware/access unconfirmed. |
| Vine, 193B Kingsway / Alfred Rewane Road | Directory lead retained; software operator site alone does not verify this charging facility. |
| Siltech, QMB Hypermart | Current operator publications name QMB, 60 kW DC, CCS2 and GBT. Registry now records CCS2 and **GB/T DC**, reported 08:00–00:00 with days unspecified. AC rating, tariff and coordinates remain unknown. |
| SAGLEV, Mega Plaza car park | Inherited primary announcement and independent listing retained. Primary URL could not be fetched in this review; no fresh operational verification claimed. |
| NNPC, Bill Clinton Drive | NNPC Retail's public posts plus NAN reporting confirm commissioning and EV facility. Do not confuse the site's solar-system capacity with charger output. |
| IBILE, Plot 3 Block C Apapa–Oshodi Expressway | IOGC operator publication and independent commissioning report support an EV charging point. No connector/rating/tariff inferred. |
| NADDC / UNN, Nsukka | Inherited UNN/NADDC institutional evidence retained. Campus pilot access is not unrestricted public access; current operation/entrance not field checked. |
| **Research lead only: Qoray, 78 Obafemi Awolowo Way** | Operator FAQ lists charging here, but the inherited Awolowo/Jara duplicate-or-relocation check is unresolved. Kept outside ordinary discovery; no extra facility, pin or hardware is claimed. |

## Sources and reuse

- [Qoray current FAQ](https://qoraymobility.com/faq): nine named locations and cross-brand access. The interactive station page returned only a JavaScript shell to the research browser; a direct public-bundle fetch failed DNS, so no fresh detail claims were extracted from it.
- [Qoray Sheraton commissioning](https://businessday.ng/technology/article/qoray-extends-ev-charging-station-to-sheraton/).
- [Possible EVS depot](https://www.possibleev.com/charging-service).
- [Cawin partner addresses](https://www.cawinmobility.com/) and [Bankrol public operator posts](https://ng.linkedin.com/company/bankrolcamelev).
- [JEMAG directory cross-check](https://electrivic.com/charging/jemag-jabi-lake-mall).
- [LumenCharge services/HQ](https://lumencharge.com/).
- [AOEV research lead](https://gochrge.com/station/de24aaab-72b2-526b-8b03-d650b6584b5e), [AMP](https://electrivic.com/charging/amp-wumego-lekki), [Vine](https://gochrge.com/station/a196163b-2532-5f94-a67d-55a80cad66ea).
- [Siltech operator publications](https://ng.linkedin.com/company/siltech-world).
- [NNPC Retail operator announcement](https://www.linkedin.com/posts/nnpc-retail-ltd_nrlselfservice-energyfortoday-energyfortomorrow-activity-7504509648641785857-qgmP), [NAN report](https://gazettengr.com/nnpc-inaugurates-smart-filling-station-in-abuja/).
- [IOGC operator report](https://www.iogc.ng/blog/sanwo-olu-commissions-nigerias-first-integrated-en), [independent commissioning report](https://frontpageng.com/sanwo-olu-inaugurates-nigerias-first-integrated-energy-hub/).

No reviews, Google/Mapbox coordinate databases, copyrighted photo galleries or bulk
directory contents were imported. Existing source links/identifiers remain. All new
Mapbox requests are owner-blocked in this session, so no new geocodes, map loads or
driving routes were requested. Existing holds for Roxettes, fleet-only swapping,
unconfirmed announced sites and ambiguous duplicates remain holds. A larger count
would be misleading without stronger consumer-access/location evidence.

`npm run stations:audit -- --report .local/station-coverage.json` regenerates the
registry inventory without a database or provider request. Supporting per-station
hardware provenance remains in `backend/src/data/nigerianStations.ts`.
