import { mkdir } from "node:fs/promises";
import sharp from "sharp";

// Run from the project root. Only the two resized, metadata-free copies go on the site.
const [id, original] = process.argv.slice(2);
if (!original || !/^[a-z0-9-]+$/.test(id)) {
  throw new Error("Usage: node scripts/photo.mjs photo-id path/to/original.jpg");
}
const dir = "public/photography";
await mkdir(dir + "/thumb", { recursive: true });
const image = sharp(original).rotate();
const source = await image.metadata();
const dimensions = [source.width, source.height];
if (source.orientation >= 5) dimensions.reverse();
async function save(folder, size, quality) {
  return image.clone()
    .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
    .webp({ quality })
    .toFile(dir + folder + id + ".webp");
}

const { width, height } = await save("/", 2560, 89);
await save("/thumb/", 720, 81);
console.log(`  - id: ${id}\n    width: ${width}\n    height: ${height}`);
console.log(`    originalSize: ${dimensions.join(" × ")} px`);
