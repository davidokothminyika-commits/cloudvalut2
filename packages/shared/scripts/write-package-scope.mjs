// Writes a package-scope marker into each build output so Node resolves
// dist/cjs as CommonJS and dist/esm as ESM regardless of the root package type.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const markers = [
  { dir: "dist/cjs", type: "commonjs" },
  { dir: "dist/esm", type: "module" },
];

for (const marker of markers) {
  const target = join(packageRoot, marker.dir);
  await mkdir(target, { recursive: true });
  await writeFile(
    join(target, "package.json"),
    `${JSON.stringify({ type: marker.type }, null, 2)}\n`,
    "utf8",
  );
}

console.log("shared: wrote package scope markers");
