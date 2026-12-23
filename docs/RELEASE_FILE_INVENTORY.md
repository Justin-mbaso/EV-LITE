# Exact release file inventory

This is the intended complete staged release relative to HEAD, including approved
uncommitted work inherited at the start. Baseline hashes distinguish preservation
from this session's refinements; they are not an authorship claim. No deletions,
private environments, QA artifacts, credentials or dependency trees are included.

Total: **177 files**. Added during this session: 39; Inherited file, refined during this session: 31; Inherited work, unchanged since baseline: 107.

| File | Baseline comparison | Purpose |
|---|---|---|
| `.github/workflows/checks.yml` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `README.md` | Inherited file, refined during this session | Canonical release documentation or integration configuration. |
| `backend/.env.template` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `backend/.vercelignore` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `backend/package-lock.json` | Inherited file, refined during this session | Lockfile for Sharp and its required dependency versions. |
| `backend/package.json` | Inherited file, refined during this session | Existing package commands plus scoped checks, image tools or Node runtime declaration. |
| `backend/scripts/enrich-vehicle-images.ts` | Inherited file, refined during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `backend/scripts/process-image-jobs.mjs` | Added during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `backend/scripts/start-production.mjs` | Inherited file, refined during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `backend/src/data/nigerianStations.ts` | Inherited file, refined during this session | Inherited curated registry, source dispositions and source-backed Siltech correction. |
| `backend/src/data/vehicleImageAssets.json` | Added during this session | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `backend/src/index.ts` | Inherited file, refined during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/src/lib/db.test.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/lib/db.ts` | Inherited file, refined during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/src/lib/httpErrors.test.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/lib/httpErrors.ts` | Added during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/src/lib/loadEnvironment.ts` | Added during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/src/lib/openaiClient.test.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/lib/openaiClient.ts` | Inherited file, refined during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/src/lib/runtime.test.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/lib/runtime.ts` | Added during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/src/models/CarRecognition.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/models/ChargingSession.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/models/StationCorrection.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/models/Vehicle.ts` | Inherited work, unchanged since baseline | Canonical release documentation or integration configuration. |
| `backend/src/models/VehicleImageAsset.ts` | Added during this session | Deterministic image/job/provider records and optional durable asset budget. |
| `backend/src/models/VehicleImageDiscovery.ts` | Added during this session | Deterministic image/job/provider records and optional durable asset budget. |
| `backend/src/models/VehicleImageProviderState.ts` | Inherited file, refined during this session | Deterministic image/job/provider records and optional durable asset budget. |
| `backend/src/models/VehicleImageResolution.ts` | Inherited file, refined during this session | Deterministic image/job/provider records and optional durable asset budget. |
| `backend/src/routes/ai/carRecognition.ts` | Inherited file, refined during this session | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/routes/ai/chargingStations.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/routes/auth/index.ts` | Inherited file, refined during this session | Authentication/onboarding protection or sanitized service-failure handling. |
| `backend/src/routes/charging/index.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/routes/vehicleImages.ts` | Inherited work, unchanged since baseline | Canonical release documentation or integration configuration. |
| `backend/src/routes/vehicleSpecifications.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/routes/vehicles/index.ts` | Inherited file, refined during this session | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/schemas/carRecognition.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/schemas/chargingSession.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/schemas/chargingStations.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/serverless.test.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/services/advisor/evAdvisorTools.ts` | Inherited work, unchanged since baseline | Canonical release documentation or integration configuration. |
| `backend/src/services/authService.ts` | Inherited file, refined during this session | Authentication/onboarding protection or sanitized service-failure handling. |
| `backend/src/services/carRecognitionService.ts` | Inherited file, refined during this session | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/chargingIntegrity.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/services/chargingSessionService.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/services/chargingStationService.test.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/services/chargingStationService.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/services/chargingStatistics.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `backend/src/services/readiness.test.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/services/recognitionSecurity.test.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `backend/src/services/vehicleCatalog/fixtures/CDLA-Permissive-2.0.txt` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/fixtures/NOTICE.md` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/fixtures/byd-dolphin-variants.json` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/fixtures/nigeria-configurations.json` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/fixtures/open-ev-configurations.json` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/identityOptions.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/openEvDataProvider.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalog/recognition.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleCatalogService.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `backend/src/services/vehicleImages/commons.ts` | Inherited file, refined during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/identity.ts` | Inherited work, unchanged since baseline | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/licensedDiscovery.ts` | Added during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/openverse.test.ts` | Added during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/openverse.ts` | Added during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/prepare.ts` | Added during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/publicFetch.ts` | Inherited file, refined during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/resolver.ts` | Inherited file, refined during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/storage.test.ts` | Added during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/storage.ts` | Added during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/vehicleImages.test.ts` | Inherited work, unchanged since baseline | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/src/services/vehicleImages/wikidata.ts` | Inherited file, refined during this session | Licensed discovery, identity matching, caching, persistence or their focused tests. |
| `backend/tsconfig.json` | Inherited file, refined during this session | Environment/runtime, connection reuse, safe errors or serverless entry compatibility. |
| `backend/vercel.json` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `docs/DEPLOYMENT.md` | Added during this session | Scoped implementation, operation, source evidence or release documentation. |
| `docs/LOCAL_DEVELOPMENT.md` | Inherited work, unchanged since baseline | Scoped implementation, operation, source evidence or release documentation. |
| `docs/NIGERIA_CORRECTIONS_REPORT.md` | Inherited work, unchanged since baseline | Scoped implementation, operation, source evidence or release documentation. |
| `docs/REAL_WORLD_READINESS_REPORT.md` | Inherited work, unchanged since baseline | Scoped implementation, operation, source evidence or release documentation. |
| `docs/RELEASE_FILE_INVENTORY.md` | Added during this session | Scoped implementation, operation, source evidence or release documentation. |
| `docs/RELEASE_READINESS_REPORT.md` | Added during this session | Scoped implementation, operation, source evidence or release documentation. |
| `docs/RUNTIME_RECOVERY_REPORT.md` | Inherited work, unchanged since baseline | Scoped implementation, operation, source evidence or release documentation. |
| `docs/STATION_COVERAGE.md` | Added during this session | Scoped implementation, operation, source evidence or release documentation. |
| `docs/STATION_PANEL_AND_VEHICLE_IMAGES.md` | Inherited work, unchanged since baseline | Scoped implementation, operation, source evidence or release documentation. |
| `docs/VEHICLE_IMAGE_COVERAGE.csv` | Added during this session | Scoped implementation, operation, source evidence or release documentation. |
| `docs/VEHICLE_IMAGE_OPERATIONS.md` | Added during this session | Scoped implementation, operation, source evidence or release documentation. |
| `frontend/.env.template` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `frontend/.vercelignore` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `frontend/index.html` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/package.json` | Inherited file, refined during this session | Existing package commands plus scoped checks, image tools or Node runtime declaration. |
| `frontend/playwright.config.ts` | Inherited file, refined during this session | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/public/brand/apple-touch-icon-180.png` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/brand/favicon.ico` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/brand/favicon.svg` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/brand/logo-dark.svg` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/brand/logo-light.svg` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/brand/mark-green.svg` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/brand/mark-white.svg` | Inherited work, unchanged since baseline | Inherited approved Electric Road brand asset or asset-use documentation. |
| `frontend/public/vehicles/IMAGE_CREDITS.json` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/public/vehicles/bmw-i4-2022-reference-v1.jpg` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/public/vehicles/byd-dolphin-2025-reference-v1.jpg` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/public/vehicles/geely-ex2-2025-reference-v1.jpg` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/public/vehicles/hyundai-ioniq-5-2024-reference-v1.jpg` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/public/vehicles/volvo-ex30-2024-reference-v1.jpg` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/scripts/production-environment.d.mts` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `frontend/scripts/production-environment.mjs` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `frontend/scripts/production-environment.test.mjs` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `frontend/scripts/run-shared-shell-qa.mjs` | Inherited file, refined during this session | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/BrandLogo.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/MapboxMapSurface.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/logo.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/navigation/NavigationRouteSetup.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/navigation/RoutePreviewPanel.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/sessions/SessionReportedReadings.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/stations/SelectedStationPanel.tsx` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/components/stations/StationDirectionsActions.tsx` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/components/stations/StationVerificationDetails.tsx` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/components/ui/feedback.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/vehicles/SavedVehiclePicker.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/vehicles/VehicleIdentitySuggestions.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/vehicles/VehicleImage.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/vehicles/VehicleProfileDialog.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/components/vehicles/VehicleThumbnail.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/data/vehicleImageAssets.ts` | Inherited work, unchanged since baseline | Reviewed licensed vehicle asset, attribution or generated static manifest. |
| `frontend/src/index.css` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/layouts/AdminLayout.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/layouts/DashboardLayout.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/pages/admin/dashboardPage.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/pages/auth/signIn.tsx` | Inherited work, unchanged since baseline | Authentication/onboarding protection or sanitized service-failure handling. |
| `frontend/src/pages/dashboard/activityPage.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/pages/dashboard/aiCarRecognitionPage.tsx` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `frontend/src/pages/dashboard/chargingJourneyPage.tsx` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/pages/dashboard/chargingStationsPage.tsx` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/pages/dashboard/navigationPage.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/pages/dashboard/vehicleOnboardingPage.tsx` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/router/protectedRoutes.tsx` | Inherited work, unchanged since baseline | Authentication/onboarding protection or sanitized service-failure handling. |
| `frontend/src/router/vehicleProfileGate.tsx` | Inherited work, unchanged since baseline | Authentication/onboarding protection or sanitized service-failure handling. |
| `frontend/src/services/api/modules/carRecognition.ts` | Inherited file, refined during this session | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `frontend/src/services/api/modules/chargingSessions.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/services/api/modules/chargingStations.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/services/api/modules/vehicleImages.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/services/api/modules/vehicleSpecifications.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `frontend/src/services/api/modules/vehicles.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/services/hooks/chargingSessions.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/services/hooks/chargingStations.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/services/hooks/resolvedVehicle.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/services/hooks/vehicleIdentityInputs.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/services/hooks/vehicleImages.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/services/hooks/vehicleSpecifications.ts` | Inherited work, unchanged since baseline | Vehicle identification/catalogue integration, owner isolation or optional image preparation. |
| `frontend/src/services/map/stationDestination.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/services/navigation/routeService.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/styles/branding.css` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/styles/mobility.css` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/styles/session2.css` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/types/ev.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/utils/connectors.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/src/utils/stationDirections.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/utils/stationVerification.ts` | Inherited work, unchanged since baseline | Inherited real-station filtering, compact station context or manual-session provenance. |
| `frontend/src/utils/vehicleImages.ts` | Inherited work, unchanged since baseline | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `frontend/tests/e2e/branding.spec.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/browser.ts` | Inherited file, refined during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/fixtures.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/navigation.spec.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/nigeria-corrections.spec.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/readiness-live.spec.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/readiness.spec.ts` | Inherited file, refined during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/release-live.spec.ts` | Added during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/session1.spec.ts` | Inherited file, refined during this session | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/session2.spec.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/tests/e2e/station-images.spec.ts` | Inherited work, unchanged since baseline | Focused regression, responsive QA or isolated live acceptance coverage. |
| `frontend/vercel.json` | Added during this session | Separate deployment configuration, names-only template or prepared CI validation. |
| `frontend/vite.config.ts` | Inherited file, refined during this session | Inherited approved branding, shared vehicle imagery, navigation or responsive presentation. |
| `package.json` | Inherited file, refined during this session | Existing package commands plus scoped checks, image tools or Node runtime declaration. |
| `scripts/audit-stations.mjs` | Added during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `scripts/check-import-case.mjs` | Added during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `scripts/enrich-vehicle-images.mjs` | Inherited file, refined during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `scripts/start-development.mjs` | Inherited work, unchanged since baseline | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `scripts/start-development.test.mjs` | Inherited work, unchanged since baseline | Canonical local startup, image batch tooling, deployment checks or registry audit. |
| `scripts/sync-static-image-manifest.mjs` | Added during this session | Canonical local startup, image batch tooling, deployment checks or registry audit. |
