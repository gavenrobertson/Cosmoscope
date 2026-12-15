import { useStore } from "./state/store";
import { LiveSky } from "./views/LiveSky";
import { MarsSurface } from "./views/MarsSurface";

export function App() {
  const view = useStore((s) => s.view);
  return view === "mars" ? <MarsSurface /> : <LiveSky />;
}
