import { Color, LinearSRGBColorSpace } from "three";

// Parse "oklch(L% C H)" (the CSS tokens) into a three.js Color, so the 3D scene
// reads the same tokens as the CSS instead of keeping its own hex values.
export function oklchToColor(str) {
  const m = /oklch\(\s*([\d.]+)%?\s+([\d.]+)\s+([\d.]+)/i.exec(str || "");
  if (!m) return new Color(1, 0, 1);
  let L = parseFloat(m[1]);
  if (str.includes("%")) L /= 100;
  const C = parseFloat(m[2]), h = (parseFloat(m[3]) * Math.PI) / 180;
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  return new Color().setRGB(
    clamp(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s),
    LinearSRGBColorSpace
  );
}
