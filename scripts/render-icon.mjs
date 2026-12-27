import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const svgPath = resolve(rootDir, "assets", "icon.svg");
const pngPath = resolve(rootDir, "assets", "icon.png");

const svg = readFileSync(svgPath, "utf8");
const resvg = new Resvg(svg, {
  fitTo: {
    mode: "width",
    value: 1024,
  },
});

const pngData = resvg.render().asPng();
writeFileSync(pngPath, pngData);
console.log(`Rendered ${pngPath} (${pngData.length} bytes, 1024x1024)`);
