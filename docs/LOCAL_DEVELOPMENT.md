# Local development

Use the canonical EV-LITE repository and the root **`npm run dev`** command. The complete fresh-clone instructions are in [README.md](../README.md#developer-setup).

1. Install Node 24.x and run `npm run setup` once.
2. Copy `backend/.env.example` to `backend/.env` and enter the authorized development MongoDB URI, explicit database name and JWT secret. Configure OpenAI there if needed.
3. Copy `frontend/.env.example` to `frontend/.env.local`; configure only public browser settings.
4. Run `npm run dev:check`, then `npm run dev`. In PowerShell, `npm.cmd` is equivalent.
5. Open http://localhost:5175. Backend API: http://localhost:3001/api. Ctrl+C stops both owned processes.

The backend uses the selected environment file before app initialization. Its MongoDB URI/database override inherited shell values. The root command fixes ports and local CORS, sends no server credentials to Vite, and waits for `[development.ready]` with connected state, the actual configured database name and port 3001. `/health` alone does not establish database identity. Missing files/values, wrong readiness identity and occupied ports stop startup instead of falling back or selecting another application.

## Existing private configuration

On this machine, ignored `.local/development.json` already points to approved private files. These paths remain supported without moving, copying or editing credentials. A fresh clone does not require that file. Optional keys are `backendEnvFile`, `frontendEnvFile` and a legacy `openAIEnvFile`; the last is an explicit allowlist for OpenAI values only and cannot supply database settings. Without overrides, the defaults are `backend/.env` and `frontend/.env.local`. There is no automatic lookup of the original repositories or another database.

Historical isolated and PowerShell launchers are retained for compatibility; they are not part of the normal startup sequence. Development and hosted deployments run the same application; environment variables select the database and integrations.

## Troubleshooting

- **Port occupied:** inspect the listener's owner. Stop only a confirmed redundant EV-LITE instance; the launcher will not terminate an unrelated process. Do not run the original checkouts alongside this application.
- **MongoDB unavailable:** inspect sanitized connection-stage diagnostics, Atlas cluster/current-IP access and DNS/TCP/TLS connectivity. Keep certificate validation enabled. Do not switch databases to hide a failure.
- **Startup takes time:** the existing ten-minute overall readiness budget accommodates unusually slow cold module loading on this Windows host; MongoDB's own connection deadlines are unchanged. Progress is printed every 30 seconds. The frontend stays stopped until actual readiness.
- **Session could not be restored:** recover the backend, then Try again; Return to sign in clears local state without bypassing authentication. Browser storage is origin-specific: older localhost ports may hold unrelated sessions.
- **Optional provider unavailable:** configure the relevant provider securely or use the existing honest unavailable/manual-review path. A running API does not establish provider readiness.

`npm run test:dev` checks configuration precedence, secret isolation, expected readiness, occupied-port behaviour and owned-process cleanup with synthetic data, without connecting to MongoDB. The ordinary backend development launcher also supports `npm --prefix backend run dev -- --self-test` and `--process-self-test`; the latter intentionally returns 23 to verify exit-code propagation.
