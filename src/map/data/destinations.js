// จุดหมายในแผนที่ — id ต้องตรงกับ PLANETS / VISITORS เพื่อ join กัน
// ตัวเลขใน facts มาจากหน้าที่ระบุใน sources เท่านั้น (ดึงเมื่อ 2026-12-01)
import { PLANETS } from "./planets.js";
import { MOONS } from "./moons.js";

const FS = { label: "NASA Planetary Fact Sheet", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/" };
const rk = (id) => PLANETS.find((p) => p.id === id).radiusKm; // รัศมีจาก PLANETS
const mk = (id) => MOONS.find((m) => m.id === id).radiusKm; // รัศมีบริวารจาก JPL (moons.js)
const sbdb = (name, sstr) => ({ label: `JPL SBDB: ${name}`, url: `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${sstr}` });
const SATS = { label: "JPL: Planetary Satellite Mean Elements", url: "https://ssd.jpl.nasa.gov/sats/elem/" };
const SATS_PHYS = { label: "JPL: Planetary Satellite Physical Parameters", url: "https://ssd.jpl.nasa.gov/sats/phys_par/" };
const nasa = (label, url) => ({ label: `NASA Science: ${label}`, url });
// รัศมีวัตถุเล็ก (km): ดาวเคราะห์แคระ = เส้นผ่านศูนย์กลางจากหน้า NASA ÷ 2; Vesta/Bennu/Halley/67P = SBDB diameter ÷ 2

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
    id: "moon", name: "Moon", aliases: ["luna", "the moon"], layer: "solar", kind: "moon", parent: "earth",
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

  // ---- ดาวเคราะห์แคระ ----
  {
    id: "ceres", name: "Ceres", aliases: ["1 Ceres", "dwarf planet", "asteroid belt"], layer: "solar", kind: "dwarf",
    type: "Dwarf planet (asteroid belt)", radiusKm: 476,
    facts: [
      "Ceres has a radius of 476 km, about 1/13 of Earth's radius.",
      "It was the first asteroid-belt member discovered (1801), and NASA's Dawn arrived in 2015.",
    ],
    sources: [nasa("Ceres Facts", "https://science.nasa.gov/dwarf-planets/ceres/facts/"), sbdb("Ceres", "Ceres")],
  },
  {
    id: "pluto", name: "Pluto", aliases: ["134340", "134340 Pluto", "dwarf planet", "kuiper belt"], layer: "solar", kind: "dwarf",
    type: "Dwarf planet", radiusKm: 1188.5,
    facts: [
      "Pluto has an equatorial diameter of about 2,377 km.",
      "It has five known moons: Charon, Nix, Hydra, Kerberos and Styx.",
    ],
    sources: [nasa("Pluto Facts", "https://science.nasa.gov/dwarf-planets/pluto/facts/"), sbdb("Pluto", "Pluto")],
  },
  {
    id: "eris", name: "Eris", aliases: ["136199", "136199 Eris", "2003 UB313", "dwarf planet"], layer: "solar", kind: "dwarf",
    type: "Dwarf planet", radiusKm: 1200,
    facts: [
      "Eris has an equatorial diameter of about 2,400 km.",
      "It was discovered on Jan. 5, 2005, from data obtained on Oct. 21, 2003.",
    ],
    sources: [nasa("Eris", "https://science.nasa.gov/dwarf-planets/eris/"), sbdb("Eris", "Eris")],
  },
  {
    id: "haumea", name: "Haumea", aliases: ["136108", "136108 Haumea", "2003 EL61", "dwarf planet"], layer: "solar", kind: "dwarf",
    type: "Dwarf planet", radiusKm: 870,
    facts: [
      "Haumea has an equatorial diameter of about 1,740 km and completes one rotation every 4 hours.",
      "It has two known moons: Namaka and Hi'iaka.",
    ],
    sources: [nasa("Haumea", "https://science.nasa.gov/dwarf-planets/haumea/"), sbdb("Haumea", "Haumea")],
  },
  {
    id: "makemake", name: "Makemake", aliases: ["136472", "136472 Makemake", "2005 FY9", "dwarf planet"], layer: "solar", kind: "dwarf",
    type: "Dwarf planet", radiusKm: 715,
    facts: [
      "Makemake has a diameter of approximately 1,430 km.",
      "It has one provisional moon, nicknamed MK 2.",
    ],
    sources: [nasa("Makemake", "https://science.nasa.gov/dwarf-planets/makemake/"), sbdb("Makemake", "Makemake")],
  },
  // ---- ดาวเคราะห์น้อย ----
  {
    id: "vesta", name: "4 Vesta", aliases: ["vesta", "asteroid"], layer: "solar", kind: "asteroid",
    type: "Asteroid (main belt)", radiusKm: 261.4,
    facts: [
      "Vesta is the second most massive body in the main asteroid belt.",
      "NASA's Dawn spacecraft circled Vesta from July 16, 2011, until Sept. 5, 2012.",
    ],
    sources: [nasa("4 Vesta", "https://science.nasa.gov/solar-system/asteroids/4-vesta/"), sbdb("4 Vesta", "Vesta")],
  },
  {
    id: "bennu", name: "101955 Bennu", aliases: ["bennu", "1999 RQ36", "asteroid"], layer: "solar", kind: "asteroid",
    type: "Near-Earth asteroid", radiusKm: 0.242,
    facts: [
      "Bennu is about one-third of a mile wide at its equator.",
      "OSIRIS-REx delivered a sample from it to Earth on Sept. 24, 2023.",
    ],
    sources: [nasa("101955 Bennu", "https://science.nasa.gov/solar-system/asteroids/101955-bennu/"), sbdb("101955 Bennu", "Bennu")],
  },
  // ---- ดาวหาง ----
  {
    id: "halley", name: "1P/Halley", aliases: ["halley", "halley's comet", "1P", "comet halley"], layer: "solar", kind: "comet",
    type: "Periodic comet", radiusKm: 5.5,
    facts: [
      "Halley's orbit period is, on average, 76 Earth years.",
      "It will return in 2061.",
    ],
    sources: [nasa("Comet 1P/Halley", "https://science.nasa.gov/solar-system/comets/1p-halley/"), sbdb("1P/Halley", "1P")],
  },
  {
    id: "67p", name: "67P/Churyumov–Gerasimenko", label: "67P", aliases: ["67p", "churyumov-gerasimenko", "churyumov", "gerasimenko", "rosetta comet", "comet 67p"],
    layer: "solar", kind: "comet", type: "Periodic comet", radiusKm: 1.7,
    facts: [
      "It was discovered on Oct. 22, 1969.",
      "Rosetta, carrying the Philae lander, rendezvoused with this comet in August 2014.",
    ],
    sources: [nasa("Comet 67P/Churyumov-Gerasimenko", "https://science.nasa.gov/solar-system/comets/67p-churyumov-gerasimenko/"), sbdb("67P/Churyumov-Gerasimenko", "67P")],
  },
  // ---- ดวงจันทร์บริวาร ----
  {
    id: "charon", name: "Charon", aliases: ["moon of pluto"], layer: "solar", kind: "moon", parent: "pluto",
    type: "Moon of Pluto", radiusKm: mk("charon"),
    facts: [
      "Charon is 1,214 km across, about half the size of Pluto.",
      "It is the largest known satellite relative to its parent body.",
    ],
    sources: [nasa("Charon", "https://science.nasa.gov/dwarf-planets/pluto/moons/charon/"), SATS, SATS_PHYS],
  },
  {
    id: "phobos", name: "Phobos", aliases: ["moon of mars"], layer: "solar", kind: "moon", parent: "mars",
    type: "Moon of Mars", radiusKm: mk("phobos"),
    facts: ["Phobos measures about 27 by 22 by 18 km.", "It orbits Mars three times a day."],
    sources: [nasa("Phobos", "https://science.nasa.gov/mars/moons/phobos/"), SATS, SATS_PHYS],
  },
  {
    id: "deimos", name: "Deimos", aliases: ["moon of mars"], layer: "solar", kind: "moon", parent: "mars",
    type: "Moon of Mars", radiusKm: mk("deimos"),
    facts: ["Deimos measures about 15 by 12 by 11 km.", "It orbits Mars every 30 hours."],
    sources: [nasa("Deimos", "https://science.nasa.gov/mars/moons/deimos/"), SATS, SATS_PHYS],
  },
  {
    id: "io", name: "Io", aliases: ["moon of jupiter", "galilean moon"], layer: "solar", kind: "moon", parent: "jupiter",
    type: "Moon of Jupiter", radiusKm: mk("io"),
    facts: [
      "Io has hundreds of volcanoes, some erupting lava fountains dozens of miles (or kilometers) high.",
      "It is only slightly larger than Earth's Moon.",
    ],
    sources: [nasa("Io", "https://science.nasa.gov/jupiter/jupiter-moons/io/"), SATS, SATS_PHYS],
  },
  {
    id: "europa", name: "Europa", aliases: ["moon of jupiter", "galilean moon"], layer: "solar", kind: "moon", parent: "jupiter",
    type: "Moon of Jupiter", radiusKm: mk("europa"),
    facts: [
      "Europa is the fourth largest of Jupiter's moons.",
      "NASA launched Europa Clipper on Oct. 14, 2024, to study whether places below the surface could support life.",
    ],
    sources: [nasa("Europa", "https://science.nasa.gov/jupiter/jupiter-moons/europa/"), SATS, SATS_PHYS],
  },
  {
    id: "ganymede", name: "Ganymede", aliases: ["moon of jupiter", "galilean moon"], layer: "solar", kind: "moon", parent: "jupiter",
    type: "Moon of Jupiter", radiusKm: mk("ganymede"),
    facts: [
      "Ganymede is the largest moon in our solar system, even bigger than the planet Mercury.",
      "It is the only moon known to have its own magnetic field.",
    ],
    sources: [nasa("Ganymede", "https://science.nasa.gov/jupiter/jupiter-moons/ganymede/"), SATS, SATS_PHYS],
  },
  {
    id: "callisto", name: "Callisto", aliases: ["moon of jupiter", "galilean moon"], layer: "solar", kind: "moon", parent: "jupiter",
    type: "Moon of Jupiter", radiusKm: mk("callisto"),
    facts: [
      "Callisto is the most heavily cratered object in our solar system.",
      "It is Jupiter's second largest moon and the third largest moon in our solar system.",
    ],
    sources: [nasa("Callisto", "https://science.nasa.gov/jupiter/jupiter-moons/callisto/"), SATS, SATS_PHYS],
  },
  {
    id: "titan", name: "Titan", aliases: ["moon of saturn"], layer: "solar", kind: "moon", parent: "saturn",
    type: "Moon of Saturn", radiusKm: mk("titan"),
    facts: [
      "Titan is Saturn's largest moon and the only moon known to have a substantial atmosphere.",
      "NASA's Dragonfly rotorcraft will launch to Titan in 2028.",
    ],
    sources: [nasa("Titan", "https://science.nasa.gov/saturn/moons/titan/"), SATS, SATS_PHYS],
  },
  {
    id: "enceladus", name: "Enceladus", aliases: ["moon of saturn"], layer: "solar", kind: "moon", parent: "saturn",
    type: "Moon of Saturn", radiusKm: mk("enceladus"),
    facts: [
      "Enceladus is only about 500 km across.",
      "Icy water particles and gas gush from its surface at approximately 400 meters per second.",
    ],
    sources: [nasa("Enceladus", "https://science.nasa.gov/saturn/moons/enceladus/"), SATS, SATS_PHYS],
  },
  {
    id: "triton", name: "Triton", aliases: ["moon of neptune"], layer: "solar", kind: "moon", parent: "neptune",
    type: "Moon of Neptune", radiusKm: mk("triton"),
    facts: [
      "Triton has a diameter of 2,700 km and is the largest of Neptune's 13 moons.",
      "Voyager 2 found surface temperatures of -235 °C.",
    ],
    sources: [nasa("Triton", "https://science.nasa.gov/neptune/moons/triton/"), SATS, SATS_PHYS],
  },
];
