// จุดหมายเพิ่มเติมของชั้นสุริยะ (2026-12-28): แถบวัตถุ ยานอวกาศ ดวงจันทร์ ดาวเคราะห์แคระ ดาวเคราะห์น้อย ดาวหาง
// ขนาดวัตถุเล็ก: ค่าใน JPL SBDB (diameter ÷ 2) ปัดเลข; ตัวเลขใน facts มาจากหน้าที่ระบุใน sources
import { MOONS } from "./moons.js";

const mk = (id) => MOONS.find((m) => m.id === id).radiusKm;
const nasa = (label, url) => ({ label: `NASA Science: ${label}`, url: `https://science.nasa.gov/${url}` });
const sbdb = (name, sstr) => ({ label: `JPL SBDB: ${name}`, url: `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${sstr}` });
const SATS = { label: "JPL: Planetary Satellite Mean Elements", url: "https://ssd.jpl.nasa.gov/sats/elem/" };
const PHYS = { label: "JPL: Planetary Satellite Physical Parameters", url: "https://ssd.jpl.nasa.gov/sats/phys_par/" };
const HORIZONS = { label: "JPL Horizons", url: "https://ssd.jpl.nasa.gov/horizons/" };
const VOYAGER = { label: "NASA Science: Voyager", url: "https://science.nasa.gov/mission/voyager/" };

const moon = (id, name, parent, planet, facts, aliases = []) => ({
  id, name, aliases: [`moon of ${parent}`, ...aliases], layer: "solar", kind: "moon", parent, type: `Moon of ${planet}`, radiusKm: mk(id),
  facts, sources: [nasa(name, `${parent}/moons/${id}/`), SATS, PHYS],
});
const rock = (id, name, sstr, kind, type, radiusKm, facts, aliases = [], more = []) => ({
  id, name, aliases, layer: "solar", kind, type, radiusKm, facts, sources: [sbdb(name, sstr), ...more],
  ...(kind === "dwarf" ? {} : { minor: true }), // ป้ายชื่อขึ้นเมื่อเข้าใกล้หรือเลือกเท่านั้น (ภาพรวมไม่รก)
});

export const SOLAR_MORE = [
  // ---- แถบวัตถุ (กล้องเล็งดวงอาทิตย์ เห็นทั้งแถบ) ----
  {
    id: "asteroid-belt", name: "Asteroid Belt", aliases: ["main belt", "asteroids", "trojans"], layer: "solar", kind: "region",
    type: "Ring of rocky bodies", radiusKm: null, view: 9, span: "about 2.1 to 3.3 AU from the Sun",
    facts: [
      "Between Mars and Jupiter circle more than a million known asteroids. All of them together weigh less than our Moon.",
      "The gaps in the belt are real: Jupiter's pull clears out orbits that keep step with it. The two swarms that share Jupiter's own path are its trojans.",
    ],
    note: "Each point stands for many asteroids. The points are an illustration of the measured spread, not single bodies.",
    sources: [nasa("Asteroids", "solar-system/asteroids/"), { label: "JPL: Kirkwood gaps in the main belt", url: "https://ssd.jpl.nasa.gov/diagrams/mb_hist.html" }],
  },
  {
    id: "kuiper-belt", name: "Kuiper Belt", aliases: ["trans-neptunian objects", "TNO", "Edgeworth-Kuiper belt"], layer: "solar", kind: "region",
    type: "Ring of icy bodies", radiusKm: null, view: 120, span: "about 30 to 55 AU from the Sun",
    facts: [
      "Beyond Neptune lies a wide ring of icy leftovers from the birth of the planets. Pluto was the first member to be found, in 1930.",
      "Many of its members, Pluto among them, circle the Sun twice in the time Neptune takes to go round three times. That keeps them safe from a collision.",
    ],
    note: "Each point stands for many bodies. The points are an illustration of the measured spread, not single bodies.",
    sources: [nasa("Kuiper Belt", "solar-system/kuiper-belt/"), nasa("Kuiper Belt Facts", "solar-system/kuiper-belt/facts/")],
  },

  // ---- ยานอวกาศ ----
  {
    id: "voyager-1", name: "Voyager 1", aliases: ["spacecraft", "probe", "golden record"], layer: "solar", kind: "craft",
    type: "Spacecraft in interstellar space", radiusKm: null,
    facts: [
      "Voyager 1 left Earth on September 5, 1977. It is the most distant thing people have ever made.",
      "It crossed into the space between the stars in August 2012, and it carries a golden record with sounds and pictures of Earth.",
    ],
    sources: [VOYAGER, HORIZONS],
  },
  {
    id: "voyager-2", name: "Voyager 2", aliases: ["spacecraft", "probe", "golden record"], layer: "solar", kind: "craft",
    type: "Spacecraft in interstellar space", radiusKm: null,
    facts: [
      "Voyager 2 is the only spacecraft that has visited Uranus and Neptune.",
      "It left on August 20, 1977, two weeks before its twin, and reached interstellar space in November 2018.",
    ],
    sources: [VOYAGER, HORIZONS],
  },
  {
    id: "new-horizons", name: "New Horizons", aliases: ["spacecraft", "probe"], layer: "solar", kind: "craft",
    type: "Spacecraft in the outer Solar System", radiusKm: null,
    facts: [
      "New Horizons flew past Pluto on July 14, 2015 and sent back the first close pictures of it.",
      "On January 1, 2019 it passed Arrokoth, the most distant world ever seen up close.",
    ],
    sources: [nasa("New Horizons", "mission/new-horizons/"), HORIZONS],
  },

  // ---- ผู้มาเยือนจากดาวอื่น ----
  {
    id: "borisov", name: "2I/Borisov", aliases: ["2I", "C/2019 Q4", "Borisov", "interstellar comet"], layer: "solar", kind: "visitor",
    type: "Interstellar comet", radiusKm: null, minor: true,
    facts: [
      "2I/Borisov was the second visitor from another star ever found, and the first that was clearly a comet.",
      "Amateur astronomer Gennadiy Borisov spotted it on August 30, 2019 with a telescope he built himself.",
    ],
    sources: [nasa("2I/Borisov", "solar-system/comets/2i-borisov/"), sbdb("2I/Borisov", "2I")],
  },

  // ---- ดวงจันทร์ของดาวเสาร์ ----
  moon("mimas", "Mimas", "saturn", "Saturn", ["Mimas carries a crater 130 km wide, almost a third of its own width.", "The way it wobbles points to a hidden ocean under its icy shell."]),
  moon("tethys", "Tethys", "saturn", "Saturn", ["Tethys is almost pure water ice.", "A canyon called Ithaca Chasma runs nearly three quarters of the way around it."]),
  moon("dione", "Dione", "saturn", "Saturn", ["Dione always turns the same face to Saturn, as our Moon does to Earth.", "The bright streaks on the side that faces backwards as it moves are ice cliffs hundreds of metres high."]),
  moon("rhea", "Rhea", "saturn", "Saturn", ["Rhea is Saturn's second-largest moon, a frozen ball of ice and rock.", "It is about three quarters ice and one quarter rock."]),
  moon("hyperion", "Hyperion", "saturn", "Saturn", ["Hyperion looks like a bath sponge, full of deep, sharp-edged craters.", "It tumbles as it goes, so nobody can say for long which way it will face."]),
  moon("iapetus", "Iapetus", "saturn", "Saturn", ["One half of Iapetus is as dark as coal and the other is as bright as snow.", "A ridge more than 10 km high runs along its equator."]),

  // ---- ดวงจันทร์ของดาวยูเรนัสและเนปจูน ----
  moon("miranda", "Miranda", "uranus", "Uranus", ["Miranda looks as if it was put together from pieces that do not match.", "Its cliff Verona Rupes may be 20 km high, the tallest known in the Solar System."]),
  moon("ariel", "Ariel", "uranus", "Uranus", ["Ariel has the brightest surface of the large moons of Uranus.", "Long valleys cut across it, and it has fewer old craters than its neighbours."]),
  moon("umbriel", "Umbriel", "uranus", "Uranus", ["Umbriel is the darkest of the large moons of Uranus.", "A bright ring about 140 km wide, on the floor of a crater, stands out on its dark face."]),
  moon("titania", "Titania", "uranus", "Uranus", ["Titania is the largest moon of Uranus.", "It has huge canyons, a sign that it was once active inside."]),
  moon("oberon", "Oberon", "uranus", "Uranus", ["Oberon is the outermost of the large moons of Uranus.", "William Herschel discovered it in 1787, on the same night as Titania."]),
  moon("proteus", "Proteus", "neptune", "Neptune", ["Proteus is about as big as a body can be before its own gravity pulls it into a ball.", "Nobody had seen it until Voyager 2 flew by in 1989, because it is dark and close to Neptune."]),

  // ---- โลกไกลหลังเนปจูน ----
  rock("sedna", "Sedna", "Sedna", "dwarf", "Distant icy world", 500, [
    "Sedna's path is so long that one trip around the Sun takes more than 10,000 years.",
    "At its nearest it is still 76 times farther from the Sun than Earth is.",
  ], ["90377", "90377 Sedna", "2003 VB12"]),
  rock("quaoar", "Quaoar", "Quaoar", "dwarf", "Dwarf planet candidate", 545, [
    "Quaoar has rings, and they lie far outside the distance where rings were thought able to last.",
    "It has a small moon called Weywot.",
  ], ["50000", "50000 Quaoar", "2002 LM60"], [{ label: "Morgado et al. 2023, Nature 614, 239 (the ring of Quaoar)", url: "https://doi.org/10.1038/s41586-022-05629-6" }]),
  rock("gonggong", "Gonggong", "Gonggong", "dwarf", "Dwarf planet candidate", 615, [
    "Gonggong is one of the reddest large bodies known beyond Neptune.",
    "The public voted on its name in 2019. It comes from a Chinese water god.",
  ], ["225088", "225088 Gonggong", "2007 OR10"]),
  rock("orcus", "Orcus", "Orcus", "dwarf", "Dwarf planet candidate", 455, [
    "Orcus moves almost like a mirror image of Pluto: when one is nearest the Sun, the other is farthest away.",
    "It has a large moon called Vanth.",
  ], ["90482", "90482 Orcus", "anti-Pluto"]),
  rock("arrokoth", "486958 Arrokoth", "486958", "asteroid", "Kuiper Belt object", 9, [
    "Arrokoth is two lumps that touched so gently that they stuck together, some four billion years ago.",
    "It is the most distant world a spacecraft has seen up close.",
  ], ["Arrokoth", "Ultima Thule", "2014 MU69"], [nasa("Arrokoth", "solar-system/kuiper-belt/arrokoth-2014-mu69/")]),

  // ---- ดาวเคราะห์น้อย ----
  rock("pallas", "2 Pallas", "Pallas", "asteroid", "Asteroid (main belt)", 256, [
    "Pallas was the second asteroid to be found, in 1802.",
    "Its path is tilted by 35 degrees, so it swings far above and below the rest of the belt.",
  ], ["Pallas"]),
  rock("hygiea", "10 Hygiea", "Hygiea", "asteroid", "Asteroid (main belt)", 204, [
    "Hygiea is the fourth-largest body in the main belt, after Ceres, Vesta and Pallas.",
    "It is dark, rich in carbon, and close to round.",
  ], ["Hygiea"]),
  rock("psyche", "16 Psyche", "Psyche", "asteroid", "Metal-rich asteroid", 111, [
    "Psyche holds an unusual amount of metal. It may be part of the core of a planet that never finished forming.",
    "NASA's Psyche spacecraft is on its way and should arrive in 2029.",
  ], ["Psyche"], [nasa("Psyche mission", "mission/psyche/")]),
  rock("ida", "243 Ida", "Ida", "asteroid", "Asteroid (main belt)", 16, [
    "Ida was the first asteroid found to have a moon of its own, a rock 1.4 km across called Dactyl.",
    "The Galileo spacecraft photographed the pair in 1993, on its way to Jupiter.",
  ], ["Ida", "Dactyl"]),
  rock("eros", "433 Eros", "Eros", "asteroid", "Near-Earth asteroid", 8.42, [
    "Eros was the first asteroid a spacecraft orbited, and the first one landed on.",
    "NEAR Shoemaker touched down there in February 2001.",
  ], ["Eros"], [nasa("433 Eros", "solar-system/asteroids/433-eros/")]),
  rock("didymos", "65803 Didymos", "Didymos", "asteroid", "Near-Earth double asteroid", 0.39, [
    "In September 2022 NASA crashed the DART spacecraft into Dimorphos, the small moon of Didymos.",
    "The hit shortened the moon's orbit by about half an hour. It was the first time people changed the path of a body in space.",
  ], ["Didymos", "Dimorphos", "DART"], [nasa("DART", "mission/dart/")]),
  rock("apophis", "99942 Apophis", "Apophis", "asteroid", "Near-Earth asteroid", 0.17, [
    "On April 13, 2029 Apophis will pass about 32,000 km above the ground, closer than many satellites.",
    "It will not hit Earth. Radar has ruled out an impact for at least the next 100 years.",
  ], ["Apophis"], [nasa("Apophis", "solar-system/asteroids/apophis/")]),
  rock("ryugu", "162173 Ryugu", "Ryugu", "asteroid", "Near-Earth asteroid", 0.448, [
    "Japan's Hayabusa2 brought pieces of Ryugu to Earth in December 2020.",
    "It is a pile of rubble held together by its own weak gravity, shaped like a spinning top.",
  ], ["Ryugu"]),
  rock("itokawa", "25143 Itokawa", "Itokawa", "asteroid", "Near-Earth asteroid", 0.165, [
    "The first asteroid dust ever brought to Earth came from Itokawa, carried by Japan's Hayabusa in 2010.",
    "It looks like two piles of rubble that gently came together.",
  ], ["Itokawa"]),

  // ---- ดาวหาง ----
  rock("hale-bopp", "C/1995 O1 (Hale–Bopp)", "C/1995 O1", "comet", "Long-period comet", 30, [
    "Hale–Bopp could be seen without a telescope for 18 months in 1996 and 1997, longer than any comet on record.",
    "Its core is about 60 km wide, several times larger than Halley's.",
  ], ["Hale-Bopp", "Hale Bopp", "Great Comet of 1997"]),
  rock("neowise", "C/2020 F3 (NEOWISE)", "C/2020 F3", "comet", "Long-period comet", 2.5, [
    "In July 2020 NEOWISE became the brightest comet in northern skies since Hale–Bopp.",
    "It will not come back for more than 6,000 years.",
  ], ["NEOWISE"]),
];
