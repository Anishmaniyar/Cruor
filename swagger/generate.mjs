import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const specPath = path.resolve(
  here,
  "../apps/api/src/docs/openapi.js",
);

const { openapiSpec } = await import(`file://${specPath}`);
const output = path.join(here, "openapi.json");

fs.writeFileSync(output, `${JSON.stringify(openapiSpec, null, 2)}\n`);
console.log(`Wrote ${output} (${Object.keys(openapiSpec.paths).length} paths)`);
