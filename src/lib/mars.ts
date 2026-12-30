// Time and the Sun at Perseverance (docs/plans/mars-surface.md). Computed here; no network.
import * as A from "astronomy-engine";

/** The mission's own clock runs on mean solar time at this longitude, wherever the rover has got to. */
const CLOCK_LON = 77.43;
/** Whole Mars days from the start of Mars Sol Date to the landing, sol 0 (18 Feb 2021). */
const LANDING = 52304;
/** A Mars day, in Earth days. */
export const SOL_DAYS = 1.0274912517;
/** Days from UTC to Terrestrial Time: 37 leap seconds and 32.184 s. */
const TT = 69.184 / 86400;

/**
 * The mission's sol, with the time of day as its fraction: 2082.5 is noon on sol 2082. Mars Sol Date from Allison and
 * McEwen (2000), as NASA's Mars24 has it; within 3 seconds of the times NASA stamps on the rover's photos.
 */
export const solAt = (t: Date) => (t.getTime() / 86400000 + 2440587.5 + TT - 2451549.5) / SOL_DAYS + 44796 - 0.0009626 + CLOCK_LON / 360 - LANDING;
/** When a sol, or part of one, is on Earth. */
export const solDate = (sol: number) => new Date(((sol + LANDING - CLOCK_LON / 360 + 0.0009626 - 44796) * SOL_DAYS + 2451549.5 - TT - 2440587.5) * 86400000);

/** Towards the Sun from a place on Mars, as [east, up, south] of length 1. Degrees; the ground's true time, not the mission's mean one. */
export function sunFrom(lat: number, lon: number, t: Date): [number, number, number] {
  const axis = A.RotationAxis(A.Body.Mars, t), n = axis.north;
  const ra = axis.ra * 15 * A.DEG2RAD, phi = lat * A.DEG2RAD, turn = (axis.spin + lon) * A.DEG2RAD;
  // Mars's equator: q where it crosses Earth's (J2000), p a quarter turn east of that.
  const q = [-Math.sin(ra), Math.cos(ra), 0];
  const p = [n.y * q[2] - n.z * q[1], n.z * q[0] - n.x * q[2], n.x * q[1] - n.y * q[0]];
  const m = A.HelioVector(A.Body.Mars, t), r = Math.hypot(m.x, m.y, m.z);
  const on = (v: number[]) => -(m.x * v[0] + m.y * v[1] + m.z * v[2]) / r;
  const a = on(q), b = on(p), c = on([n.x, n.y, n.z]);
  const out = Math.cos(turn) * a + Math.sin(turn) * b; // away from the axis, at this longitude
  return [Math.cos(turn) * b - Math.sin(turn) * a, Math.cos(phi) * out + Math.sin(phi) * c, Math.sin(phi) * out - Math.cos(phi) * c];
}
