import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { BodyDef } from "../lib/astro";
import { siderealHours } from "../lib/astro";
import { LOOKS, DEG, poleToScene, texture, atmosphereMaterial, earthMaterial, ringGeometry } from "./looks";
import { registry } from "./registry";

const SEGMENTS = 64;

/** One body: textured sphere on its real axis, plus clouds, atmosphere and rings where they exist. */
export function Body({ def }: { def: BodyDef }) {
  const handle = useMemo(() => {
    const look = LOOKS[def.id];
    const group = new THREE.Group();   // placed on the orbit
    const tilt = new THREE.Group();    // axis along the IAU pole
    tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleToScene(look.pole));
    const spin = new THREE.Group();    // rotation about the pole
    group.add(tilt);
    tilt.add(spin);

    const geo = new THREE.SphereGeometry(def.radius, SEGMENTS, SEGMENTS / 2);
    let material: THREE.Material;
    if (def.id === "Sun") {
      const m = new THREE.MeshBasicMaterial({ map: texture(look.map) });
      m.color.setScalar(2.4); // HDR, so bloom picks up the Sun and nothing else
      material = m;
    } else if (def.id === "Earth") {
      material = earthMaterial(look);
    } else {
      material = new THREE.MeshStandardMaterial({ map: texture(look.map), roughness: 1, metalness: 0 });
    }
    spin.add(new THREE.Mesh(geo, material));

    let clouds: THREE.Mesh | null = null;
    if (look.clouds) {
      clouds = new THREE.Mesh(
        new THREE.SphereGeometry(def.radius * 1.012, SEGMENTS, SEGMENTS / 2),
        new THREE.MeshStandardMaterial({ alphaMap: texture(look.clouds, false), transparent: true, depthWrite: false, roughness: 1 })
      );
      spin.add(clouds);
    }
    if (look.atmo) {
      tilt.add(new THREE.Mesh(new THREE.SphereGeometry(def.radius * 1.035, SEGMENTS, SEGMENTS / 2), atmosphereMaterial(look.atmo)));
    }
    if (look.ring) {
      const ring = new THREE.Mesh(
        ringGeometry(def.radius * 1.24, def.radius * 2.27),
        new THREE.MeshBasicMaterial({ map: texture(look.ring), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(0.95, 0.9, 0.82) })
      );
      ring.rotation.x = -Math.PI / 2;
      tilt.add(ring);
    }

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    return {
      group,
      radius: def.radius,
      hasRing: !!look.ring,
      setTime(date: Date) {
        // Earth: sidereal time puts the real hemisphere in daylight (texture's prime
        // meridian sits on local +X). Others: true rate, arbitrary phase.
        if (def.id === "Earth") {
          spin.rotation.y = siderealHours(date) * 15 * DEG;
          if (clouds && !reduceMotion) clouds.rotation.y = (date.getTime() / 3.6e6) * 0.004;
        } else if (!reduceMotion) {
          spin.rotation.y = (date.getTime() / 3.6e6 / look.rot) * Math.PI * 2;
        }
      },
    };
  }, [def]);

  useEffect(() => {
    registry.bodies[def.id] = handle;
    return () => { delete registry.bodies[def.id]; };
  }, [def.id, handle]);

  return <primitive object={handle.group} />;
}
