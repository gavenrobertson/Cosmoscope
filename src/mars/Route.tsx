import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { LineMaterial, type LineMaterialParameters } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { tokenColor } from "../lib/oklch";
import type { Ground } from "./ground";

/** A line's material, drawn a hair nearer the camera, so the ground it lies on, which has fewer points further off, never cuts it up. */
function stroke(look: LineMaterialParameters) {
  const material = new LineMaterial({ ...look, toneMapped: false, depthWrite: false });
  material.onBeforeCompile = (s) => {
    const mark = "vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );";
    if (!s.vertexShader.includes(mark)) console.warn("Mars route: three's line shader has changed");
    s.vertexShader = s.vertexShader.replace(mark, `${mark}\nstart.xyz *= 0.992; end.xyz *= 0.992;`);
  };
  return material;
}

/** The way the rover came: one line, the same width near and far, hidden where the ground is in front of it. */
export function Route({ ground }: { ground: Ground }) {
  const size = useThree((s) => s.size);
  const lines = useMemo(() => {
    const at: number[] = [];
    for (const p of ground.line) for (let i = 3; i < p.length; i += 3) at.push(p[i - 3], p[i - 2], p[i - 1], p[i], p[i + 1], p[i + 2]);
    const geometry = new LineSegmentsGeometry().setPositions(at);
    // A dark edge under the line, as maps draw their roads: the ground is as bright as the line in places.
    return [
      new LineSegments2(geometry, stroke({ color: tokenColor("--bg"), linewidth: 4, transparent: true, opacity: 0.5 })),
      new LineSegments2(geometry, stroke({ color: tokenColor("--ink"), linewidth: 2, transparent: true })),
    ].map((l, i) => { l.renderOrder = i + 1; return l; });
  }, [ground]);
  useEffect(() => { for (const l of lines) l.material.resolution.set(size.width, size.height); }, [lines, size]);
  useEffect(() => () => { for (const l of lines) { l.geometry.dispose(); l.material.dispose(); } }, [lines]);
  return <>{lines.map((l, i) => <primitive key={i} object={l} />)}</>;
}
