import { setUnits, useStore } from "../state/store";

/** Miles or kilometres for every distance on the page: imperial unless the visitor picks metric (docs/plans/units.md). */
export function UnitsSwitch() {
  const units = useStore((s) => s.units);
  return (
    <div className="units" role="group" aria-label="Distance units">
      <button type="button" aria-pressed={units === "imperial"} onClick={() => setUnits("imperial")}>Mi</button>
      <span aria-hidden="true">·</span>
      <button type="button" aria-pressed={units === "metric"} onClick={() => setUnits("metric")}>Km</button>
    </div>
  );
}
