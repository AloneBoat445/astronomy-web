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

const STOOP = {
  label: "Stoop et al. 2023, A&A 670, A108 (NGC 6611 in the Eagle Nebula: 1,706 pc)",
  url: "https://arxiv.org/abs/2207.08452",
};
const MESSIER = "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/";
const NASA_M16 = { label: "NASA Science: Messier 16 (Eagle Nebula)", url: `${MESSIER}messier-16/` };
const NASA_M1 = { label: "NASA Science: Messier 1 (Crab Nebula)", url: `${MESSIER}messier-1/` };
const NASA_M57 = { label: "NASA Science: Messier 57 (Ring Nebula)", url: `${MESSIER}messier-57/` };
const NASA_M45 = { label: "NASA Science: Messier 45 (Pleiades)", url: `${MESSIER}messier-45/` };
const LIN = {
  label: "Lin et al. 2023, ApJ 952, 161 (radio parallax of the Crab Pulsar: 1.90 kpc)",
  url: "https://arxiv.org/abs/2306.01617",
};
const WESSON = {
  label: "Wesson et al. 2024, MNRAS 528, 3392 (JWST images of the Ring Nebula; 790 pc)",
  url: "https://arxiv.org/abs/2308.09027",
};
const MELIS = {
  label: "Melis et al. 2014, Science 345, 1029 (VLBI distance to the Pleiades: 136.2 pc)",
  url: "https://arxiv.org/abs/1408.6544",
};
const MILLER = {
  label: "Miller-Jones et al. 2021, Science 371, 1046 (Cygnus X-1: 2.22 kpc, 21.2 solar masses)",
  url: "https://arxiv.org/abs/2102.09091",
};
const HYG = { label: "HYG Database v4.2 (CC BY-SA 4.0), astronexus", url: "https://codeberg.org/astronexus/hyg" };
const CLOUD_NOTE = "The cloud's shape is an illustration, not a survey map.";

export const GALAXY = [
  {
    // จุดชมดาวสว่างรอบดวงอาทิตย์ (ไม่ใช่วัตถุ): กล้องเล็งดวงอาทิตย์ เห็นวงบอกระยะ
    id: "bright-stars", name: "Bright stars", aliases: ["Solar neighbourhood", "Solar neighborhood", "Range rings"],
    kind: "region", type: "Real stars around the Sun",
    l: 0, b: 0, distanceLy: 0, kpc: null,
    facts: [
      "These are the stars you can see without a telescope, from 100 to 3,000 light-years away, each in its measured place.",
      "Bigger dots are truly brighter stars, and the colour shows how hot each one is: blue is hotter, orange is cooler.",
      "The rings mark distance from the Sun along the plane of the Milky Way.",
    ],
    note: "Distances beyond about 1,000 light-years can be far off.",
    sources: [HYG],
  },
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
    note: CLOUD_NOTE,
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
    note: CLOUD_NOTE,
    facts: [
      "The Orion Nebula is a stellar nursery: an enormous cloud of dust and gas where new stars are forming.",
      "It is the closest large star-forming region to Earth.",
      "Four massive stars at its heart, called the Trapezium, light up the gas around them.",
    ],
    sources: [MENTEN, NASA_M42],
  },
  {
    // M16 / NGC 6611: l 16.95°, b +0.79°; 1,706 pc ≈ 5,560 ly
    id: "pillars-of-creation", name: "Pillars of Creation", aliases: ["Eagle Nebula", "M16", "Messier 16", "NGC 6611"],
    kind: "nebula", type: "Star-forming nebula",
    l: 16.95, b: 0.79, distanceLy: 5560, kpc: 1.706,
    note: CLOUD_NOTE,
    facts: [
      "The Pillars of Creation are towers of cold gas and dust, about 4 to 5 light-years tall, inside the Eagle Nebula.",
      "Winds and ultraviolet light from a nearby cluster of young stars slowly wear them away.",
      "New stars are forming inside, hidden from view by the dust.",
    ],
    sources: [STOOP, NASA_M16],
  },
  {
    // M1 (พัลซาร์): RA 83.633°, Dec +22.014° → l 184.56°, b −5.78°; 1.90 kpc ≈ 6,200 ly
    id: "crab-nebula", name: "Crab Nebula", aliases: ["M1", "Messier 1", "NGC 1952", "Crab Pulsar", "SN 1054"],
    kind: "nebula", type: "Supernova remnant",
    l: 184.56, b: -5.78, distanceLy: 6200, kpc: 1.9,
    note: CLOUD_NOTE,
    facts: [
      "The Crab Nebula is what is left of a star that exploded. Chinese astronomers recorded the new light in the sky in 1054.",
      "At its centre is a pulsar, a neutron star that flashes about 30 times every second.",
      "The blue glow inside comes from electrons moving near the speed of light. The filaments are the star's torn-off gas.",
    ],
    sources: [LIN, NASA_M1],
  },
  {
    // M57: RA 283.396°, Dec +33.029° → l 63.17°, b +13.98°; 790 pc ≈ 2,580 ly
    id: "ring-nebula", name: "Ring Nebula", aliases: ["M57", "Messier 57", "NGC 6720"],
    kind: "nebula", type: "Planetary nebula",
    l: 63.17, b: 13.98, distanceLy: 2580, kpc: 0.79,
    note: CLOUD_NOTE,
    facts: [
      "The Ring Nebula is gas thrown off by a Sun-like star at the end of its life.",
      "It only looks like a ring because we see it end-on. Turn it around and it is longer than it is wide.",
      "The bright shell holds some 20,000 dense clumps of gas, counted by the James Webb Space Telescope.",
    ],
    sources: [WESSON, NASA_M57],
  },
  {
    // M45: RA 56.75°, Dec +24.117° → l 166.57°, b −23.52°; 136.2 pc = 444 ly
    id: "pleiades", name: "Pleiades",
    aliases: ["M45", "Messier 45", "Seven Sisters", "Subaru", "Alcyone", "Atlas", "Electra", "Maia", "Merope", "Taygeta", "Pleione", "Celaeno", "Asterope"],
    kind: "cluster", type: "Open star cluster",
    l: 166.57, b: -23.52, distanceLy: 444, kpc: 0.1362,
    note: "The nine named stars are placed as they look from Earth. Their depth and the dust are illustrative.",
    facts: [
      "The Pleiades are a family of more than a thousand young stars held loosely together by gravity.",
      "The brightest are easy to see with the naked eye from a dark place.",
      "The blue haze is dust that reflects the light of the stars.",
    ],
    sources: [MELIS, NASA_M45],
  },
  {
    // Cyg X-1: RA 299.590°, Dec +35.202° → l 71.33°, b +3.07°; 2.22 kpc ≈ 7,240 ly
    id: "cygnus-x-1", name: "Cygnus X-1", aliases: ["Cyg X-1", "HDE 226868", "V1357 Cygni"],
    kind: "stellar-bh", type: "Black hole and blue supergiant",
    l: 71.33, b: 3.07, distanceLy: 7240, kpc: 2.22,
    note: "Drawn far larger than its real size. The real star is only slightly stretched and does not reach the black hole.",
    facts: [
      "Cygnus X-1 is a black hole of about 21 Suns that pulls gas from a blue supergiant star.",
      "The two circle each other every 5.6 days, only a quarter of the distance from the Earth to the Sun apart.",
      "The star is about 22 times wider than the Sun and has about 41 times its mass.",
    ],
    sources: [MILLER],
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
