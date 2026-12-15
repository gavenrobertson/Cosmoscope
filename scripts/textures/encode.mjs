// Encodes one map tier to KTX2: node encode.mjs <src> <out> <width> <color|data|normal> [etc1s quality]
// ktx2-encoder is pinned to 0.5.4: 0.6.0 refuses inputs over 12 megapixels.
import fs from "node:fs";
import sharp from "sharp";
import { encodeToKTX2 } from "ktx2-encoder";

const [src, out, w, kind, q] = process.argv.slice(2);
const quality = +(q ?? 230);
const width = +w;
const png = await sharp(src, { limitInputPixels: false })
  .resize(width, width / 2, { fit: "fill", kernel: "lanczos3" })
  .removeAlpha().png({ compressionLevel: 1 }).toBuffer();
const imageDecoder = async (buf) => {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};
const common = { generateMipmap: true, isYFlip: true, imageDecoder };
const options = {
  color: { ...common, isUASTC: false, qualityLevel: quality, compressionLevel: 2, isSetKTX2SRGBTransferFunc: true },
  data: { ...common, isUASTC: false, qualityLevel: quality, compressionLevel: 2, isSetKTX2SRGBTransferFunc: false, isPerceptual: false },
  // Normals: UASTC with rate-distortion optimisation (about 30% smaller after zstd, no visible loss in close-ups).
  normal: { ...common, isUASTC: true, isNormalMap: true, needSupercompression: true, enableRDO: true, rdoQualityLevel: 2, isSetKTX2SRGBTransferFunc: false, isPerceptual: false },
}[kind];
fs.writeFileSync(out, await encodeToKTX2(new Uint8Array(png), options));
