// Planet and Sun positions from astronomy-engine (VSOP87, arcsecond-level; no network).
// Spacecraft positions come from JPL Horizons (src/lib/spacecraft.ts).
import * as A from "astronomy-engine";
import { CRAFT_IDS, craftDay, craftKm, isCraft, type CraftId } from "./spacecraft";

export const AU_KM = 149597870.7;
export const C_KMS = 299792.458;
const EQJ_ECL = A.Rotation_EQJ_ECL();
export const DAY = 86400000;

export type BodyId = "Sun" | "Mercury" | "Venus" | "Earth" | "Mars" | "Jupiter" | "Saturn" | "Uranus" | "Neptune";

/** Anything the visitor can pick and fly to. */
export type TargetId = BodyId | CraftId;
export { CRAFT_IDS, isCraft, type CraftId };

export interface BodyDef { id: BodyId; period: number; radius: number }

/** period in days (0 for the Sun); radius in scene units (enlarged, see DESIGN.md). */
export const BODIES: BodyDef[] = [
  { id: "Sun", period: 0, radius: 1.1 },
  { id: "Mercury", period: 87.97, radius: 0.16 },
  { id: "Venus", period: 224.7, radius: 0.26 },
  { id: "Earth", period: 365.26, radius: 0.27 },
  { id: "Mars", period: 686.98, radius: 0.2 },
  { id: "Jupiter", period: 4332.6, radius: 0.62 },
  { id: "Saturn", period: 10759, radius: 0.54 },
  { id: "Uranus", period: 30687, radius: 0.4 },
  { id: "Neptune", period: 60190, radius: 0.39 },
];
export const BODY_IDS = BODIES.map((b) => b.id);
/** The name in a link: planets as they are ("Saturn"), spacecraft with hyphens ("voyager-1"). */
export const linkName = (id: TargetId) => (isCraft(id) ? id.toLowerCase().replaceAll(" ", "-") : id);
/** A name from a hand-typed link, matched without regard to case ("saturn" finds Saturn). */
export const idFromLink = (s: string | null): TargetId | undefined =>
  s === null ? undefined : [...BODY_IDS, ...CRAFT_IDS].find((b) => linkName(b).toLowerCase() === s.toLowerCase());

/** Square-root distance scale so Mercury and Neptune fit on one phone screen. */
export const SCALE = 10;
export const sceneRadius = (au: number) => SCALE * Math.sqrt(au);

/** Heliocentric ecliptic position in scene units (y up = ecliptic north). */
export function scenePos(id: BodyId, date: Date): [number, number, number] {
  if (id === "Sun") return [0, 0, 0];
  const v = A.RotateVector(EQJ_ECL, A.HelioVector(id as A.Body, date));
  const r = Math.hypot(v.x, v.y, v.z);
  const k = sceneRadius(r) / r;
  return [v.x * k, v.z * k, -v.y * k];
}

/** Heliocentric position in km (ecliptic of J2000), or null for a spacecraft outside its path. */
export function helioKm(id: TargetId, date: Date): [number, number, number] | null {
  if (id === "Sun") return [0, 0, 0];
  if (isCraft(id)) return craftKm(id, craftDay(date));
  const v = A.RotateVector(EQJ_ECL, A.HelioVector(id as A.Body, date));
  return [v.x * AU_KM, v.y * AU_KM, v.z * AU_KM];
}

/** Heliocentric ecliptic km to scene units, on the same scale. */
export function kmToScene([x, y, z]: readonly [number, number, number], out: [number, number, number] = [0, 0, 0]) {
  const r = Math.hypot(x, y, z), k = sceneRadius(r / AU_KM) / r;
  out[0] = x * k; out[1] = z * k; out[2] = -y * k;
  return out;
}

export interface Readout { au: number; km: number; lightSec: number; rateKms: number; fromSun: boolean }

const planetAu = (id: BodyId, date: Date) => {
  const v = A.GeoVector(id === "Earth" ? A.Body.Sun : (id as A.Body), date, true);
  return Math.hypot(v.x, v.y, v.z);
};
/** From Earth now to where the craft was when it sent what arrives now, as GeoVector does for the planets. Null outside its path. */
function craftAu(id: CraftId, date: Date) {
  const e = A.RotateVector(EQJ_ECL, A.HelioVector(A.Body.Earth, date)), now = craftDay(date);
  const from = (day: number) => {
    const p = craftKm(id, day);
    return p && Math.hypot(p[0] - e.x * AU_KM, p[1] - e.y * AU_KM, p[2] - e.z * AU_KM);
  };
  let km = from(now);
  // Just after launch the signal can have left before the path begins: the plain distance stands.
  for (let i = 0; km !== null && i < 3; i++) km = from(now - km / C_KMS / 86400) ?? km;
  return km === null ? null : km / AU_KM;
}
const distanceAu = (id: TargetId, date: Date) => (isCraft(id) ? craftAu(id, date) : planetAu(id, date));

/** Distance from Earth (from the Sun, for Earth). Null for a spacecraft outside its path. */
export function distanceKm(id: BodyId, date: Date): number;
export function distanceKm(id: TargetId, date: Date): number | null;
export function distanceKm(id: TargetId, date: Date) {
  const au = distanceAu(id, date);
  return au === null ? null : au * AU_KM;
}

/** That distance, with its light time and range rate. */
export function readout(id: BodyId, date: Date): Readout;
export function readout(id: TargetId, date: Date): Readout | null;
export function readout(id: TargetId, date: Date): Readout | null {
  const au = distanceAu(id, date);
  if (au === null) return null;
  // The rate over the next minute, or in the last minute of a spacecraft's path, the one before.
  const next = distanceAu(id, new Date(date.getTime() + 60000));
  const rate = next !== null ? next - au : au - (distanceAu(id, new Date(date.getTime() - 60000)) ?? au);
  const km = au * AU_KM;
  return { au, km, lightSec: km / C_KMS, rateKms: (rate * AU_KM) / 60, fromSun: id === "Earth" };
}

/** Greenwich apparent sidereal time, in hours. */
export const siderealHours = (date: Date) => A.SiderealTime(date);
