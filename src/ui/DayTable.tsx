import { C_KMS, distanceKm, isCraft, type TargetId } from "../lib/astro";
import { DAY } from "../lib/day";
import { dayShort, distShort, hms, lightTimeParts } from "../lib/format";
import { glideTo, stopGlide } from "../state/glide";
import { LIMIT, displayTime, getState, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

const EITHER_SIDE = 7;

/**
 * A row a day, seven either side of the day on the clock, each at the clock's time of day, so the middle row is
 * the readouts' figures. Amber is today's row. A row moves the clock to its day; today's goes back to now.
 */
export function DayTable({ id }: { id: TargetId }) {
  useSecondTick();
  const offset = useStore((s) => s.offsetMs);
  const units = useStore((s) => s.units);
  const t = displayTime(), today = Math.floor(Date.now() / DAY);
  const rows = Array.from({ length: 2 * EITHER_SIDE + 1 }, (_, i) => {
    const k = i - EITHER_SIDE, date = new Date(t.getTime() + k * DAY);
    return { k, date, day: Math.floor(date.getTime() / DAY), km: distanceKm(id, date) };
  }).flatMap((r) => (r.km !== null && (r.k === 0 || Math.abs(offset + r.k * DAY) <= LIMIT) ? [{ ...r, km: r.km }] : [])); // no row the clock can't reach, or outside a spacecraft's path
  if (!rows.length) return null;
  function go(day: number) {
    // Mid-glide the time is part way through a day nobody chose: count whole days from where it was going.
    const base = stopGlide() ?? getState().offsetMs, from = Math.floor((Date.now() + base) / DAY);
    glideTo(day === today ? 0 : base + (day - from) * DAY);
  }
  return (
    <section className="sheet-section" aria-labelledby="days-title">
      <h3 className="label-mono" id="days-title">Day by day</h3>
      <p className="sheet-text">At {hms(t).slice(0, 5)} UTC each day. Pick a day to move the clock there.</p>
      <table className="day-table" aria-labelledby="days-title">
        <thead>
          <tr><th scope="col">Date</th><th scope="col">{id === "Earth" ? "From Sun" : "From Earth"}</th><th scope="col">Light time</th></tr>
        </thead>
        <tbody>
          {/* Keyed by day, so the row that was pressed keeps the focus as it moves to the middle. */}
          {rows.map(({ k, date, day, km }) => (
            <tr key={day} className={day === today ? "is-today" : k === 0 ? "is-shown" : undefined} onClick={() => go(day)}>
              <th scope="row">
                <button type="button" aria-current={k === 0 ? "true" : undefined}>
                  {dayShort(date)}<span className="visually-hidden"> {date.getUTCFullYear()}{day === today && ", today"}</span>
                </button>
              </th>
              <td>{distShort(km, units, isCraft(id))}</td>
              <td>{lightTimeParts(km / C_KMS).map((p) => p.join(" ")).join(" ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
