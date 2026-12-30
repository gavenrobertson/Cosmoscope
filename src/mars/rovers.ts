// What differs between the two rovers (docs/plans/curiosity.md): everything else in the Mars view is the same for both.
import type { MarsClock } from "../lib/mars";
import { getState, useStore, type RoverId } from "../state/store";

export interface Rover {
  id: RoverId;
  name: string;
  /** Its page. */
  path: string;
  /** Its ground, in public/mars, and the Worker's answers about it. */
  files: string; api: string;
  /** Touchdown, in ms: its clock goes no further back. */
  landed: number;
  clock: MarsClock;
  /** The compass bearing the view opens from: the rover seen from there has its route beyond it. */
  from: number;
  /** NASA's page for one of its photos, and for all of a sol's. */
  photo: (id: string) => string; album: (sol: number) => string;
}

export const ROVERS: Record<RoverId, Rover> = {
  perseverance: {
    id: "perseverance", name: "Perseverance", path: "/mars", files: "/mars/jezero/", api: "/api/mars/",
    landed: Date.UTC(2021, 1, 18, 20, 43, 49), clock: { lon: 77.43, landing: 52304 }, from: 246,
    photo: (id) => `https://mars.nasa.gov/mars2020/multimedia/raw-images/${id}`,
    album: (sol) => `https://mars.nasa.gov/mars2020/multimedia/raw-images/?begin_sol=${sol}&end_sol=${sol}`,
  },
  curiosity: {
    id: "curiosity", name: "Curiosity", path: "/mars/curiosity", files: "/mars/gale/", api: "/api/mars/curiosity/",
    landed: Date.UTC(2012, 7, 6, 5, 17, 57), clock: { lon: 137.41, landing: 49269 }, from: 178,
    photo: (id) => `https://mars.nasa.gov/raw_images/${id}`,
    album: (sol) => `https://mars.nasa.gov/msl/multimedia/raw-images/?begin_sol=${sol}&end_sol=${sol}`,
  },
};
/** The one whose page is open. */
export const theRover = () => ROVERS[getState().rover];
export const useRover = () => ROVERS[useStore((s) => s.rover)];
