// Six photographs per body from NASA's Image and Video Library, each looked at by eye (docs/plans/details-photos.md).
// Titles are NASA's, shortened where long, and credits are NASA's. The library dates a photo by when it was posted
// (1998 for Voyager's Neptune), so `taken` comes from NASA's description of each one.
import type { BodyId } from "../lib/astro";

export interface Photo {
  id: string;
  title: string;
  /** The year it was taken, or the years, for a mosaic. */
  taken: string;
  credit: string;
  /** Said wherever the colors, the brightness or the light itself aren't what an eye would see. */
  note?: string;
}

const APL = "NASA/JHUAPL/Carnegie Institution of Washington";
const SDO = "NASA/GSFC/SDO";
const SSI = "NASA/JPL/Space Science Institute";
const SSI_CIT = "NASA/JPL-Caltech/Space Science Institute";
const SIMON = "NASA, ESA, A. Simon (GSFC), M.H. Wong and A. Hsu (UC Berkeley)";

export const PHOTOS: Record<BodyId, Photo[]> = {
  Sun: [
    { id: "PIA26681", title: "The Sun from Solar Dynamics Observatory", taken: "2025", credit: SDO, note: "Ultraviolet" },
    { id: "GSFC_20171208_Archive_e000923", title: "Largest Sunspot of the Solar Cycle", taken: "2014", credit: "NASA/SDO", note: "Colorized" },
    { id: "GSFC_20171208_Archive_e001980", title: "Solar Flare Erupts on Sept. 8, 2010", taken: "2010", credit: "NASA/SDO", note: "Ultraviolet" },
    { id: "PIA21598", title: "Cascading Post-coronal Loops", taken: "2017", credit: SDO, note: "Ultraviolet" },
    { id: "PIA20604", title: "Towering Arches", taken: "2016", credit: SDO, note: "Ultraviolet" },
    { id: "PIA22645", title: "Detailed Loops Above an Active Region", taken: "2018", credit: SDO, note: "Ultraviolet" },
  ],
  Mercury: [
    { id: "PIA11245", title: "Mercury as Never Seen Before", taken: "2008", credit: APL },
    { id: "PIA16853", title: "Colors of the Innermost Planet", taken: "2011–12", credit: APL, note: "Enhanced color" },
    { id: "GSFC_20171208_Archive_e001834", title: "Crater in Mercury’s Caloris Basin", taken: "2011", credit: APL },
    { id: "PIA18808", title: "Hemingway’s Color", taken: "2014", credit: APL, note: "Enhanced color" },
    { id: "PIA12034", title: "A Trio of Craters: Munch, Sander, and Poe", taken: "2008", credit: APL },
    { id: "PIA02413", title: "Hero Rupes Scarp", taken: "1974", credit: "NASA/JPL" },
  ],
  Venus: [
    { id: "PIA10124", title: "Approaching Venus", taken: "2007", credit: APL },
    { id: "PIA00124", title: "Infrared Image of Low Clouds on Venus", taken: "1990", credit: "NASA/JPL", note: "False color" },
    { id: "PIA00086", title: "Mosaic of Large Impact Craters", taken: "1990", credit: "NASA/JPL", note: "Radar" },
    { id: "PIA00111", title: "Venus Colorized Clouds", taken: "1990", credit: "NASA/JPL", note: "Colorized" },
    { id: "PIA00215", title: "Alpha Regio", taken: "1990–92", credit: "NASA/JPL", note: "Radar" },
    { id: "PIA00089", title: "Eistla Region", taken: "1990–92", credit: "NASA/JPL", note: "Radar" },
  ],
  Earth: [
    { id: "as17-148-22727", title: "Earth Seen by the Apollo 17 Crew", taken: "1972", credit: "NASA" },
    { id: "as08-14-2383", title: "Earth over the Horizon of the Moon", taken: "1968", credit: "NASA" },
    { id: "art002e000192", title: "Earth From the Perspective of Artemis II", taken: "2026", credit: "NASA" },
    { id: "as11-44-6551", title: "View of Moon Limb, with Earth on the Horizon", taken: "1969", credit: "NASA" },
    { id: "epic-view-of-africa-and-europe-from-a-million-miles-away_19927967400_o", title: "Africa and Europe from a Million Miles Away", taken: "2015", credit: "NASA" },
    { id: "PIA00134", title: "Earth–Moon Conjunction", taken: "1992", credit: "NASA/JPL", note: "Enhanced color" },
  ],
  Mars: [
    { id: "PIA03154", title: "Hubble’s View of Mars", taken: "2001", credit: "NASA and the Hubble Heritage Team (STScI/AURA)" },
    { id: "PIA19400", title: "Sunset in Mars’ Gale Crater", taken: "2015", credit: "NASA/JPL-Caltech/MSSS/Texas A&M Univ." },
    { id: "PIA16239", title: "Self-Portrait by Curiosity Rover Arm Camera", taken: "2012", credit: "NASA/JPL-Caltech/MSSS" },
    { id: "PIA19839", title: "Strata at Base of Mount Sharp", taken: "2014", credit: "NASA/JPL-Caltech/MSSS", note: "Color balanced as on Earth" },
    { id: "PIA02982", title: "Color Mosaic of Olympus Mons", taken: "1978", credit: "NASA/JPL" },
    { id: "PIA17944", title: "Martian Dune After Crossing It", taken: "2014", credit: "NASA/JPL-Caltech/MSSS", note: "Color balanced as on Earth" },
  ],
  Jupiter: [
    { id: "PIA04866", title: "Cassini Jupiter Portrait", taken: "2000", credit: SSI },
    { id: "PIA01370", title: "Jupiter’s Great Red Spot", taken: "1979", credit: "NASA/JPL" },
    { id: "PIA01324", title: "Crescent Jupiter", taken: "1979", credit: "NASA/JPL-Caltech" },
    { id: "PIA00144", title: "Jupiter with Satellites Io and Europa", taken: "1979", credit: "NASA/JPL" },
    { id: "PIA21219", title: "Juno Captures Jupiter ‘Pearl’", taken: "2016", credit: "NASA/JPL-Caltech/SwRI/MSSS" },
    { id: "PIA00343", title: "Jupiter from Voyager", taken: "1979", credit: "NASA/JPL/USGS", note: "Enhanced color" },
  ],
  Saturn: [
    { id: "PIA06193", title: "The Greatest Saturn Portrait …Yet", taken: "2004", credit: SSI },
    { id: "PIA17172", title: "The Day the Earth Smiled", taken: "2013", credit: "NASA/JPL-Caltech/SSI", note: "Faint rings brightened" },
    { id: "PIA14646", title: "Hexagon and Rings", taken: "2012", credit: SSI_CIT, note: "Near infrared" },
    { id: "PIA12826", title: "Catching Its Tail", taken: "2011", credit: SSI_CIT },
    { id: "PIA11667", title: "The Rite of Spring", taken: "2009", credit: SSI, note: "Rings brightened" },
    { id: "PIA01364", title: "Saturn Taken from Voyager 2", taken: "1981", credit: "NASA/JPL" },
  ],
  Uranus: [
    { id: "PIA18182", title: "Uranus as Seen by NASA’s Voyager 2", taken: "1986", credit: "NASA/JPL-Caltech" },
    { id: "PIA00143", title: "Uranus: Final Image", taken: "1986", credit: "NASA/JPL" },
    { id: "PIA01977", title: "Uranus Rings", taken: "1986", credit: "NASA/JPL" },
    { id: "stsci-h-p1906c-f-514x514.a", title: "Hubble Reveals Uranus’ Dynamic Atmosphere", taken: "2018", credit: SIMON, note: "False color" },
    { id: "PIA00142", title: "Uranus Ring System", taken: "1986", credit: "NASA/JPL" },
    { id: "PIA01280", title: "Hubble Captures Detailed Image of Uranus’ Atmosphere", taken: "1995", credit: "NASA/JPL/STScI", note: "False color" },
  ],
  Neptune: [
    { id: "PIA01492", title: "Neptune Full Disk View", taken: "1989", credit: "NASA/JPL", note: "Processed color" },
    { id: "PIA00052", title: "Neptune Great Dark Spot in High Resolution", taken: "1989", credit: "NASA/JPL", note: "Processed color" },
    { id: "PIA02215", title: "Crescents of Neptune and Triton", taken: "1989", credit: "NASA/JPL" },
    { id: "PIA00058", title: "Neptune Clouds Showing Vertical Relief", taken: "1989", credit: "NASA/JPL" },
    { id: "PIA02207", title: "Neptune’s Rings", taken: "1989", credit: "NASA/JPL" },
    { id: "stsci-h-p1906d-f-514x514.a", title: "Hubble Reveals Neptune’s Dynamic Atmosphere", taken: "2018", credit: SIMON, note: "False color" },
  ],
};

/** The library's own thumbnail: up to 640 px on its long side, 5 to 120 KB. */
export const photoSrc = (p: Photo) => `https://images-assets.nasa.gov/image/${p.id}/${p.id}~thumb.jpg`;
export const photoPage = (p: Photo) => `https://images.nasa.gov/details/${p.id}`;
