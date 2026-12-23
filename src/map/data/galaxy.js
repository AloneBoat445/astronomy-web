// จุดหมายชั้น Milky Way — ค่าจริงทุกตัว ที่มาอยู่ใน sources (ตรวจเมื่อ 2026-12-14)
// l/b = พิกัดดาราจักร (องศา) จาก SIMBAD, distanceLy = ระยะจากดวงอาทิตย์ (ปีแสง, ปัดจาก kpc ของเปเปอร์)
// kpc = ค่าในเปเปอร์ตรงตัว (1 kpc ≈ 3,261.56 ปีแสง)

const GRAVITY = {
  label: "GRAVITY Collaboration 2019, A&A 625, L10 (Sgr A*: distance 8.178 kpc, mass 4.152 million Suns)",
  url: "https://arxiv.org/abs/1904.05721",
};
const EHT = {
  label: "Event Horizon Telescope 2022: first image of Sagittarius A*",
  url: "https://eventhorizontelescope.org/blog/astronomers-reveal-first-image-black-hole-heart-our-galaxy",
};
const SHULL = {
  label: "Shull, Darling & Danforth 2021, Gaia EDR3 distances to the Carina Nebula (2.35 kpc)",
  url: "https://arxiv.org/abs/2103.07922",
};
const MENTEN = {
  label: "Menten et al. 2007, A&A 474, 515 (The distance to the Orion Nebula: 414 pc)",
  url: "https://arxiv.org/abs/0709.0485",
};
const NASA_M42 = { label: "NASA Science: Messier 42 (Orion Nebula)", url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-42/" };
const BAUM = {
  label: "Baumgardt & Vasiliev 2021, MNRAS (globular cluster distances; Omega Centauri: 5.426 kpc)",
  url: "https://arxiv.org/abs/2105.09526",
};
const PIET = {
  label: "Pietrzyński et al. 2019, Nature 567, 200 (LMC distance: 49.59 kpc)",
  url: "https://arxiv.org/abs/1903.08096",
};
const GRACZYK = {
  label: "Graczyk et al. 2020, ApJ 904, 13 (SMC distance: 62.44 kpc)",
  url: "https://arxiv.org/abs/2010.08754",
};
const NASA_OMEGA = { label: "NASA Science: Omega Centauri (Hubble)", url: "https://science.nasa.gov/asset/hubble/omega-centauri-2" };
const NASA_MW = { label: "NASA Science: The Milky Way Galaxy", url: "https://science.nasa.gov/resource/the-milky-way-galaxy/" };
const NASA_LOC = { label: "NASA: Milky Way and Our Location", url: "https://www.nasa.gov/image-article/milky-way-our-location" };
const XU = {
  label: "Xu et al. 2013, ApJ 769, 15 (On the nature of the Local spiral arm)",
  url: "https://arxiv.org/abs/1304.0526",
};

export const GALAXY = [
  {
    // ตามสเปก: วางที่ l = 0°, b = 0° พอดี (กลางดาราจักรของฉาก)
    id: "sgr-a-star", name: "Sagittarius A*", aliases: ["Sgr A*", "Sgr A star", "Sagittarius A star", "galactic centre", "galactic center"],
    kind: "black-hole", type: "Supermassive black hole",
    l: 0, b: 0, distanceLy: 26700, kpc: 8.178,
    facts: [
      "Sagittarius A* is the supermassive black hole at the centre of the Milky Way, about 4.15 million times the mass of the Sun.",
      "The GRAVITY instrument measured its distance to within 0.3% by following a star that orbits it.",
      "In 2022 the Event Horizon Telescope released the first image of its glowing ring around a dark shadow.",
    ],
    note: "Star orbits are illustrative.",
    sources: [GRAVITY, EHT],
  },
  {
    // จุดวาด: ห่างดวงอาทิตย์ 1,000 ปีแสง ไปทาง l = 90° (ทิศหมุนของดาราจักร ≈ แนวแขนที่ดวงอาทิตย์)
    id: "orion-arm", name: "Orion Arm", aliases: ["Orion Spur", "Orion-Cygnus Arm", "Local Arm", "our arm"],
    kind: "arm", type: "Spiral arm (our home arm)",
    l: 90, b: 0, distanceLy: 1000, kpc: null, here: true,
    facts: [
      "Our Sun lies in the Orion Arm, also called the Orion Spur or Local Arm, between the Sagittarius and Perseus arms.",
      "Radio measurements suggest it is a long arm, possibly a branch of the Perseus arm, rather than a short spur.",
    ],
    sources: [NASA_MW, NASA_LOC, XU],
  },
  {
    // NGC 3372 (SIMBAD): l 287.6°, b −0.6°
    id: "carina-nebula", name: "Carina Nebula", aliases: ["NGC 3372", "Great Carina Nebula", "Eta Carinae Nebula"],
    kind: "nebula", type: "Star-forming nebula",
    l: 287.6, b: -0.6, distanceLy: 7700, kpc: 2.35,
    note: "The cloud's shape is an illustration, not a survey map.",
    facts: [
      "The Carina Nebula is a giant cloud of gas and dust where new stars are being born.",
      "It holds young star clusters such as Trumpler 14 and Trumpler 16, and the massive star Eta Carinae.",
      "Its distance comes from Gaia parallaxes of the hot young stars inside it.",
    ],
    sources: [SHULL],
  },
  {
    // M42: RA 83.82°, Dec −5.39° → l 209.0°, b −19.4° (แปลงด้วย galToXyz กลับไปตรง RA/Dec); 414 pc ≈ 1,350 ly
    id: "orion-nebula", name: "Orion Nebula", aliases: ["M42", "Messier 42", "NGC 1976", "Great Orion Nebula"],
    kind: "nebula", type: "Star-forming nebula",
    l: 209.0, b: -19.4, distanceLy: 1350, kpc: 0.414,
    note: "The cloud's shape is an illustration, not a survey map.",
    facts: [
      "The Orion Nebula is a stellar nursery: an enormous cloud of dust and gas where new stars are forming.",
      "It is the closest large star-forming region to Earth.",
      "Four massive stars at its heart, called the Trapezium, light up the gas around them.",
    ],
    sources: [MENTEN, NASA_M42],
  },
  {
    // NGC 5139 (SIMBAD): l 309.1°, b +15.0°
    id: "omega-centauri", name: "Omega Centauri", aliases: ["ω Centauri", "Omega Cen", "omega cen", "NGC 5139"],
    kind: "cluster", type: "Globular cluster",
    l: 309.1, b: 15.0, distanceLy: 17700, kpc: 5.426,
    facts: [
      "Omega Centauri is a globular cluster: a tight ball of very old stars orbiting the Milky Way.",
      "It is the largest and brightest globular cluster in the sky, visible to the naked eye from the Southern Hemisphere.",
      "Its distance combines Gaia, Hubble and earlier measurements.",
    ],
    sources: [BAUM, NASA_OMEGA],
  },
  {
    // LMC (SIMBAD): l 280.5°, b −32.9°
    id: "lmc", name: "Large Magellanic Cloud", aliases: ["LMC", "Large Magellanic"],
    kind: "galaxy", type: "Satellite galaxy",
    l: 280.5, b: -32.9, distanceLy: 162000, kpc: 49.59,
    facts: [
      "The Large Magellanic Cloud is a small nearby galaxy that lies far outside the Milky Way's disc.",
      "Its distance was measured to about one per cent using pairs of eclipsing stars.",
    ],
    sources: [PIET],
  },
  {
    // SMC (SIMBAD): l 302.8°, b −44.3°
    id: "smc", name: "Small Magellanic Cloud", aliases: ["SMC", "Small Magellanic"],
    kind: "galaxy", type: "Satellite galaxy",
    l: 302.8, b: -44.3, distanceLy: 204000, kpc: 62.44,
    facts: [
      "The Small Magellanic Cloud is a dwarf galaxy near the Large Magellanic Cloud.",
      "Its distance was measured to better than 2% using pairs of eclipsing stars.",
    ],
    sources: [GRACZYK],
  },
];
