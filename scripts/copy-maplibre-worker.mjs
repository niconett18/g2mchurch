// MapLibre GL v6 decodes map tiles in a Web Worker that lives in its own file.
// Webpack bundles the main library but not that worker file, so we copy it to
// public/ before every dev or build run and point MapLibre to it with
// setWorkerUrl(). The copy is git-ignored, so it always matches the installed
// maplibre-gl version.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const pkgPath = require.resolve("maplibre-gl/package.json");
const { version } = JSON.parse(readFileSync(pkgPath, "utf8"));

const source = join(dirname(pkgPath), "dist", "maplibre-gl-worker.mjs");
const targetDir = join(root, "public", "maplibre");
mkdirSync(targetDir, { recursive: true });
// Drop the source map comment: the .map file is not copied, and the browser
// would otherwise request it and log a 404.
const code = readFileSync(source, "utf8").replace(/\n\/\/# sourceMappingURL=.*$/m, "\n");
writeFileSync(join(targetDir, "maplibre-gl-worker.js"), code);

console.log(`Copied MapLibre ${version} worker to public/maplibre/`);
