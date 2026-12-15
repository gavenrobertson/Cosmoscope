import { Color, LinearSRGBColorSpace } from "three";

/** Parse a CSS "oklch(L% C H)" token into a three.js Color, so the scene reads the same tokens as the CSS. */
export function oklchToColor(str: string): Color {
  const m = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i.exec(str || "");
  if (!m) return new Color(1, 0, 1);
  const L = parseFloat(m[1]) / (m[2] ? 100 : 1);
  const C = parseFloat(m[3]), h = (parseFloat(m[4]) * Math.PI) / 180;
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const c = (x: number) => Math.min(1, Math.max(0, x));
  return new Color().setRGB(
    c(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s),
    c(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s),
    c(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s),
    LinearSRGBColorSpace
  );
}

export const cssToken = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const tokenColor = (name: string) => oklchToColor(cssToken(name));
export const tokenNumber = (name: string, fallback = 0) => parseFloat(cssToken(name)) || fallback;
