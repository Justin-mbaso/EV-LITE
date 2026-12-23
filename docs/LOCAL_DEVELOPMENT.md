# Canonical local application

Run this command in PowerShell:

```powershell
npm.cmd --prefix "C:\Users\Admin\Desktop\Work\EV-LITE" run dev
```

Use **http://localhost:5175**. Its API is **http://localhost:3001/api**. The only permitted database for this command is **evliter_dev**. Do not run development commands in the original EVLiter-Workspace repositories alongside it. Close older localhost tabs and use the canonical URL; browser storage is separate for each origin/port.

This command works from any terminal directory. The root launcher uses the consolidated frontend and backend, checks isolated configuration, refuses occupied ports instead of silently choosing a new port, and starts Vite only after the backend reports the actual connected database identity and listening port. Vite uses Node 24's native configuration loader; the historical runner loader failed with a 60-second transport timeout. It stops its own child process trees if either service exits or on Ctrl+C. It does not kill another process that owns a port. No shell interpolation, TLS bypass, production fallback or dependency installation is performed.

## Private configuration

No existing environment file has been changed. On this machine, ignored `.local/development.json` contains **file paths only** pointing to the existing restricted development environment and approved public browser settings. The standard environment file supplies only the existing OpenAI allowlist through the isolated backend launcher; its MongoDB configuration is never used. Credentials are read in memory and never printed or copied to the frontend. The frontend API destination is set by the root launcher, regardless of an inherited VITE_API_BASE_URL.

For a fresh clone, the defaults are `backend/.env.development.local`, optional OpenAI fallback `backend/.env`, and `frontend/.env.local`. Set the isolated file to `MONGODB_DB=evliter_dev` and `NODE_ENV=development`, with a database user restricted to that database. Enter credentials only in your local editor, never in shell history or Git. Do not copy the administrator database URI into the isolated file. Existing private files may instead be referenced with `backendEnvFile`, `openAIEnvFile`, and `frontendEnvFile` in the ignored path configuration.

```powershell
npm.cmd run dev:check  # file validation only; no MongoDB connection
npm.cmd run test:dev   # synthetic launcher/isolation/port/cleanup checks
```

Actual readiness is the `[development.ready]` diagnostic with database `evliter_dev`, readyState `1`, and port `3001`; `/health` alone is insufficient. If the database fails, the frontend does not start. The overall cold-start budget is ten minutes, with progress every thirty seconds: an isolated Mongoose module import took 246 seconds on this Windows host during verification. This is separate from the unchanged MongoDB server-selection/connection deadlines. Diagnose DNS, TCP, TLS and Atlas current-IP access with certificate validation enabled; do not switch databases or open unrestricted network access.

If restoration fails because the API is unavailable, use **Try again** after recovery or **Return to sign in**, which clears local session state. Invalid/expired sessions follow existing server validation and refresh handling. This does not grant access to protected routes or reset any password.
