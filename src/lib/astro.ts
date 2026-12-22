// Planet and Sun positions from astronomy-engine (VSOP87, arcsecond-level; no network).
// Spacecraft positions will come from JPL Horizons through the Worker.
import * as A from "astronomy-engine";

export const AU_KM = 149597870.7;
export const C_KMS = 299792.458;
const EQJ_ECL = A.Rotation_EQJ_ECL();
export const DAY = 86400000;

export type BodyId = "Sun" | "Mercury" | "Venus" | "Earth" | "Mars" | "Jupiter" | "Saturn" | "Uranus" | "Neptune";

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
/** A body name from a hand-typed link, matched without regard to case ("saturn" finds Saturn). */
export const bodyIdFrom = (s: string | null): BodyId | undefined =>
  s === null ? undefined : BODY_IDS.find((b) => b.toLowerCase() === s.toLowerCase());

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

export interface Readout { au: number; km: number; lightSec: number; rateKms: number; fromSun: boolean }

const distanceAu = (id: BodyId, date: Date) => {
  const v = A.GeoVector(id === "Earth" ? A.Body.Sun : (id as A.Body), date, true);
  return Math.hypot(v.x, v.y, v.z);
};
/** Distance from Earth (from the Sun, for Earth). */
export const distanceKm = (id: BodyId, date: Date) => distanceAu(id, date) * AU_KM;

/** That distance, with its light time and range rate. */
export function readout(id: BodyId, date: Date): Readout {
  const au = distanceAu(id, date);
  const later = distanceAu(id, new Date(date.getTime() + 60000));
  const km = au * AU_KM;
  return { au, km, lightSec: km / C_KMS, rateKms: ((later - au) * AU_KM) / 60, fromSun: id === "Earth" };
}

/** Greenwich apparent sidereal time, in hours. */
export const siderealHours = (date: Date) => A.SiderealTime(date);
