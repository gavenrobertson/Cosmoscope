// Real positions from astronomy-engine (VSOP87-based, MIT). Prototype stand-in for
// the JPL Horizons proxy planned in the brief; planets don't need an API call.
import * as A from "astronomy-engine";

export const AU_KM = 149597870.7;
const C_KMS = 299792.458;
const EQJ_ECL = A.Rotation_EQJ_ECL();

export const BODIES = [
  { id: "Sun",     period: 0,     radius: 1.1 },
  { id: "Mercury", period: 87.97, radius: 0.16 },
  { id: "Venus",   period: 224.7, radius: 0.26 },
  { id: "Earth",   period: 365.26, radius: 0.27 },
  { id: "Mars",    period: 686.98, radius: 0.2 },
  { id: "Jupiter", period: 4332.6, radius: 0.62 },
  { id: "Saturn",  period: 10759, radius: 0.54, ring: true },
  { id: "Uranus",  period: 30687, radius: 0.4 },
  { id: "Neptune", period: 60190, radius: 0.39 },
];

// Square-root distance scale so Mercury and Neptune fit on one phone screen.
export const SCALE = 10;
export function sceneRadius(au) { return SCALE * Math.sqrt(au); }

// Heliocentric ecliptic position in scene units (y up = ecliptic north).
export function scenePos(id, date) {
  if (id === "Sun") return [0, 0, 0];
  const eq = A.HelioVector(id, date);
  const v = A.RotateVector(EQJ_ECL, eq);
  const r = Math.hypot(v.x, v.y, v.z);
  const k = sceneRadius(r) / r;
  return [v.x * k, v.z * k, -v.y * k];
}

export function geo(id, date) {
  if (id === "Earth") {
    const s = A.GeoVector("Sun", date, true);
    return { dist: Math.hypot(s.x, s.y, s.z), fromSun: true };
  }
  const v = A.GeoVector(id, date, true);
  const eq = A.EquatorFromVector(v);
  return { dist: eq.dist, ra: eq.ra, dec: eq.dec };
}

export function readout(id, date) {
  const g = geo(id, date);
  const later = geo(id, new Date(date.getTime() + 60000));
  const km = g.dist * AU_KM;
  return {
    au: g.dist,
    km,
    lightSec: km / C_KMS,
    rateKms: ((later.dist - g.dist) * AU_KM) / 60,
    fromSun: !!g.fromSun,
    ra: g.ra,
    dec: g.dec,
  };
}
