import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { resolve, dirname, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = [];
function visit(directory) { for (const entry of readdirSync(directory, { withFileTypes: true })) { const path = resolve(directory, entry.name); if (entry.isDirectory()) visit(path); else if (/\.[cm]?[jt]sx?$/.test(path)) files.push(path); } }
for (const directory of ["frontend/src", "frontend/tests", "backend/src", "backend/scripts"]) visit(resolve(root, directory));
const failures = []; let checked = 0;
for (const file of files) for (const match of readFileSync(file, "utf8").matchAll(/(?:from\s*|import\s*\(\s*|import\s*)["']([^"']+)["']/g)) {
  const specifier = match[1].split("?")[0];
  if (!specifier.startsWith(".") && !specifier.startsWith("@/")) continue;
  const candidate = specifier.startsWith("@/") ? resolve(root, "frontend/src", specifier.slice(2)) : resolve(dirname(file), specifier);
  const alternatives = [candidate, ...(/\.m?js$/.test(candidate) ? [candidate.replace(/\.m?js$/, ".ts"), candidate.replace(/\.m?js$/, ".tsx"), candidate.replace(/\.mjs$/, ".mts")] : []), ...(!extname(candidate) ? [candidate + ".ts", candidate + ".tsx", candidate + ".json", resolve(candidate, "index.ts"), resolve(candidate, "index.tsx")] : [])];
  const found = alternatives.find(path => existsSync(path) && statSync(path).isFile());
  if (!found) { failures.push({ file: relative(root, file), import: specifier, issue: "missing-local-import" }); continue; }
  let directory = root, valid = true;
  for (const part of relative(root, found).split(/[\\/]/)) { if (part === ".." || !readdirSync(directory).includes(part)) { valid = false; break; } directory = resolve(directory, part); }
  if (!valid) failures.push({ file: relative(root, file), import: specifier, issue: "case-or-root-mismatch" });
  checked++;
}
console.log(JSON.stringify({ platform: process.platform, sourceFiles: files.length, checkedLocalImports: checked, failures }, null, 2));
if (failures.length) process.exitCode = 1;
