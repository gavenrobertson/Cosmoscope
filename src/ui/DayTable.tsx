import { C_KMS, distanceKm, isCraft, type TargetId } from "../lib/astro";
import { addDays, dayNumber } from "../lib/day";
import { dayShort, distShort, lightTimeParts, timeText } from "../lib/format";
import { glideTo, stopGlide } from "../state/glide";
import { LIMIT, displayTime, getState, offsetPlusDays, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

const EITHER_SIDE = 7;

/**
 * A row a day, seven either side of the day on the clock, each at the clock's time of day, so the middle row is
 * the readouts' figures. Amber is today's row. A row moves the clock to its day; today's goes back to now.
 */
export function DayTable({ id }: { id: TargetId }) {
  useSecondTick();
  useStore((s) => s.offsetMs); // re-render while scrubbing
  const units = useStore((s) => s.units);
  const t = displayTime(), now = Date.now(), today = dayNumber(now);
  const rows = Array.from({ length: 2 * EITHER_SIDE + 1 }, (_, i) => {
    const k = i - EITHER_SIDE, date = addDays(t, k);
    return { k, date, day: dayNumber(date), km: distanceKm(id, date) };
  }).flatMap((r) => (r.km !== null && (r.k === 0 || Math.abs(r.date.getTime() - now) <= LIMIT) ? [{ ...r, km: r.km }] : [])); // no row the clock can't reach, or outside a spacecraft's path
  if (!rows.length) return null;
  function go(day: number) {
    // Mid-glide the time is part way through a day nobody chose: count whole days from where it was going.
    const base = stopGlide() ?? getState().offsetMs, from = dayNumber(Date.now() + base);
    glideTo(day === today ? 0 : offsetPlusDays(base, day - from));
  }
  return (
    <section className="sheet-section" aria-labelledby="days-title">
      <h3 className="label-mono" id="days-title">Day by day</h3>
      <p className="sheet-text">At {timeText(t, false)} each day. Pick a day to move the clock there.</p>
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
                  {dayShort(date)}<span className="visually-hidden"> {date.getFullYear()}{day === today && ", today"}</span>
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
