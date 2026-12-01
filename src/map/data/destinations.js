// จุดหมายในแผนที่ — id ต้องตรงกับ PLANETS / VISITORS เพื่อ join กัน
// ตัวเลขใน facts มาจากหน้าที่ระบุใน sources เท่านั้น (ดึงเมื่อ 2026-12-01)
import { PLANETS } from "./planets.js";

const FS = { label: "NASA Planetary Fact Sheet", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/" };
const rk = (id) => PLANETS.find((p) => p.id === id).radiusKm; // รัศมีจาก PLANETS

export const DESTINATIONS = [
  {
    id: "sun", name: "Sun", aliases: ["sol", "star"], layer: "solar", kind: "star",
    type: "Yellow dwarf star (G2 V)", radiusKm: 700000,
    facts: [
      "The Sun is a huge ball of hydrogen and helium, about 4.5 billion years old.",
      "More than 330,000 Earths would be needed to match its mass.",
    ],
    sources: [{ label: "NASA Science: Sun Facts", url: "https://science.nasa.gov/sun/facts/" }],
  },
  {
    id: "mercury", name: "Mercury", aliases: ["innermost planet"], layer: "solar", kind: "planet",
    type: "Terrestrial planet", radiusKm: rk("mercury"),
    facts: ["Mercury is 4,879 km across and circles the Sun in 88.0 days.", "It has no moons."],
    sources: [FS],
  },
  {
    id: "venus", name: "Venus", aliases: ["morning star", "evening star"], layer: "solar", kind: "planet",
    type: "Terrestrial planet", radiusKm: rk("venus"),
    facts: ["Venus has a mean temperature of 464 °C, hotter than Mercury.", "It orbits the Sun every 224.7 days."],
    sources: [FS],
  },
  {
    id: "earth", name: "Earth", aliases: ["home", "terra", "world"], layer: "solar", kind: "planet",
    type: "Terrestrial planet", radiusKm: rk("earth"),
    facts: ["Earth has one moon and a mean temperature of 15 °C.", "A year here lasts 365.2 days."],
    sources: [FS],
  },
  {
    id: "moon", name: "Moon", aliases: ["luna", "the moon"], layer: "solar", kind: "moon",
    type: "Natural satellite of Earth", radiusKm: 1740,
    facts: [
      "The Moon is an average of 384,400 km from Earth and orbits it in about 27 Earth days.",
      "Gravity on its surface is one-sixth of Earth's.",
    ],
    sources: [{ label: "NASA Science: Moon Facts", url: "https://science.nasa.gov/moon/facts/" }],
  },
  {
    id: "mars", name: "Mars", aliases: ["red planet"], layer: "solar", kind: "planet",
    type: "Terrestrial planet", radiusKm: rk("mars"),
    facts: ["Mars has 2 moons and a mean temperature of -65 °C.", "A day on Mars lasts 24.7 hours."],
    sources: [FS],
  },
  {
    id: "jupiter", name: "Jupiter", aliases: ["gas giant", "jove"], layer: "solar", kind: "planet",
    type: "Gas giant", radiusKm: rk("jupiter"),
    facts: ["Jupiter is 142,984 km across and has 95 known moons.", "Its day is only 9.9 hours long."],
    sources: [FS],
  },
  {
    id: "saturn", name: "Saturn", aliases: ["ringed planet"], layer: "solar", kind: "planet",
    type: "Gas giant", radiusKm: rk("saturn"),
    facts: ["Saturn's density is 687 kg/m³, lower than any other planet.", "It has 274 known moons."],
    sources: [FS],
  },
  {
    id: "uranus", name: "Uranus", aliases: ["ice giant"], layer: "solar", kind: "planet",
    type: "Ice giant", radiusKm: rk("uranus"),
    facts: ["Uranus takes 30,589 days to orbit the Sun.", "It has 28 known moons."],
    sources: [FS],
  },
  {
    id: "neptune", name: "Neptune", aliases: ["ice giant", "outermost planet"], layer: "solar", kind: "planet",
    type: "Ice giant", radiusKm: rk("neptune"),
    facts: ["Neptune is 4,515 million km from the Sun and takes 59,800 days to orbit it.", "It has 16 known moons."],
    sources: [FS],
  },
  {
    id: "oumuamua", name: "ʻOumuamua", aliases: ["1I", "1I/2017 U1", "1I/ʻOumuamua", "ʻOumuamua", "interstellar visitor"],
    layer: "solar", kind: "visitor", type: "Interstellar object", radiusKm: null,
    facts: [
      "Discovered on Oct. 19, 2017 by the Pan-STARRS1 telescope, it was the first known interstellar visitor.",
      "It is up to 400 meters long, about ten times longer than wide.",
    ],
    articleSlug: "oumuamua", liveSource: "sbdb",
    sources: [{ label: "NASA Science: 'Oumuamua", url: "https://science.nasa.gov/solar-system/comets/oumuamua/" }],
  },
  {
    id: "3i-atlas", name: "3I/ATLAS", aliases: ["3I", "C/2025 N1", "ATLAS", "interstellar comet"],
    layer: "solar", kind: "visitor", type: "Interstellar comet", radiusKm: null,
    facts: [
      "Discovered on July 1, 2025 by the ATLAS survey telescope in Chile, it is the third known interstellar object.",
      "It passed the Sun at about 1.4 au around Oct. 30, 2025.",
    ],
    liveSource: "sbdb",
    sources: [{ label: "NASA Science: Comet 3I/ATLAS", url: "https://science.nasa.gov/solar-system/comets/3i-atlas/" }],
  },
];
