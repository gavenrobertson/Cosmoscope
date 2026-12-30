import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { LineMaterial, type LineMaterialParameters } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { tokenColor } from "../lib/oklch";
import { rover } from "./Follow";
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

/**
 * The way the rover came: one line, the same width near and far, hidden where the ground is in front of it. Bright as
 * far as the rover had driven by the sol shown, faint from there on.
 */
export function Route({ ground }: { ground: Ground }) {
  const size = useThree((s) => s.size);
  const { lines, driven, upTo } = useMemo(() => {
    const { at, starts } = ground.track, n = starts.length, ends: number[] = [];
    // How many stretches there are before each point: none joins two pieces.
    const upTo = new Uint32Array(n);
    for (let i = 1; i < n; i++) {
      upTo[i] = upTo[i - 1] + (starts[i] ? 0 : 1);
      if (!starts[i]) for (let k = 3 * i - 3; k < 3 * i + 3; k++) ends.push(at[k]);
    }
    const whole = new LineSegmentsGeometry().setPositions(ends), driven = new LineSegmentsGeometry();
    for (const name of ["instanceStart", "instanceEnd"]) driven.setAttribute(name, whole.getAttribute(name));
    // A dark edge under the line, as maps draw their roads: the ground is as bright as the line in places.
    const lines = [
      new LineSegments2(whole, stroke({ color: tokenColor("--bg"), linewidth: 4, transparent: true, opacity: 0.5 })),
      new LineSegments2(whole, stroke({ color: tokenColor("--ink"), linewidth: 1, transparent: true, opacity: 0.5 })),
      new LineSegments2(driven, stroke({ color: tokenColor("--ink"), linewidth: 2, transparent: true })),
    ];
    lines.forEach((l, i) => { l.renderOrder = i + 1; l.frustumCulled = false; });
    return { lines, driven, upTo };
  }, [ground]);
  useEffect(() => { for (const l of lines) l.material.resolution.set(size.width, size.height); }, [lines, size]);
  useEffect(() => () => { for (const l of lines) { l.geometry.dispose(); l.material.dispose(); } }, [lines]);
  const full = useMemo(() => lines.map((l) => l.material.opacity), [lines]);
  useFrame(() => { lines.forEach((l, i) => { l.material.opacity = full[i] * rover.groundIn; }); driven.instanceCount = upTo[rover.passed]; lines[2].visible = driven.instanceCount > 0; });
  return <>{lines.map((l, i) => <primitive key={i} object={l} />)}</>;
}
