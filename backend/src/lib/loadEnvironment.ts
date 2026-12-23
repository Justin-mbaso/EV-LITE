import { config } from "dotenv";
import { isProductionRuntime } from "./runtime.js";

// Preserve the launchers' dotenv path/precedence locally. Deployments receive
// their configuration exclusively from the platform, before modules initialize.
if (!isProductionRuntime()) {
  config({
    ...(process.env.DOTENV_CONFIG_PATH ? { path: process.env.DOTENV_CONFIG_PATH } : {}),
    override: process.env.DOTENV_CONFIG_OVERRIDE === "true",
    quiet: process.env.DOTENV_CONFIG_QUIET !== "false",
  });
}
