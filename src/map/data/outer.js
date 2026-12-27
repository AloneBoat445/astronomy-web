// จุดหมายนอกทางช้างเผือก: กลุ่มท้องถิ่น (group) และเอกภพใกล้เรา/ลาเนียเคีย (cosmos)
// l/b = พิกัดดาราจักร (องศา, คิดจาก RA/Dec ของ OpenNGC), mpc = ระยะในเปเปอร์ (เมกะพาร์เซก), ตรวจเมื่อ 2026-12-26
// disc = จานจริง: [RA, Dec, มุมแกนยาว, เอียง (ลบ = ขอบใกล้อยู่อีกด้าน), รัศมี (ลิปดา)] มุม/ขนาดจาก OpenNGC; look = ลวดลาย (ภาพประกอบ ดู spiral.js)
const paper = (label, url) => ({ label, url });
const messier = (n, name) => paper(`NASA Science: Messier ${n} (${name})`, `https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-${n}/`);

const LI = paper("Li et al. 2021, ApJ 920, 84 (M31 distance: 761 kpc)", "https://arxiv.org/abs/2107.08029");
const BREUVAL = paper("Breuval et al. 2023, ApJ 951, 118 (M33 distance: 840 kpc)", "https://arxiv.org/abs/2304.00037");
export const MCC = paper("McConnachie 2012, AJ 144, 4 (galaxies in and around the Local Group)", "https://arxiv.org/abs/1204.1562");
const BLAKE = paper("Blakeslee et al. 2009, ApJ 694, 556 (Virgo 16.5 Mpc, Fornax 20.0 Mpc)", "https://arxiv.org/abs/0901.1138");
const JORDAN = paper("Jordán et al. 2007, ApJS 169, 213 (the ACS Fornax Cluster Survey)", "https://arxiv.org/abs/astro-ph/0702320");
const M51 = paper("McQuinn et al. 2016, ApJ 826, 21 (M51 distance: 8.58 Mpc)", "https://arxiv.org/abs/1606.04120");
const M104 = paper("McQuinn et al. 2016, AJ 152, 144 (M104 distance: 9.55 Mpc)", "https://arxiv.org/abs/1610.03857");
const FREEDMAN = paper("Freedman et al. 2001, ApJ 553, 47 (Hubble Key Project Cepheid distances)", "https://arxiv.org/abs/astro-ph/0012376");
const SIDES = paper("Iye & Yagi 2024 (which side is nearer: M31, NGC 253)", "https://arxiv.org/abs/2407.05737");
const HARRIS = paper("Harris, Rejkuba & Harris 2010, PASA 27, 457 (Centaurus A distance: 3.8 Mpc)", "https://arxiv.org/abs/0911.3180");
const MUTLU = paper("Mutlu-Pakdil et al. 2021 (NGC 253 at about 3.5 Mpc, main galaxy of the Sculptor group)", "https://arxiv.org/abs/2108.09312");
const MOUHCINE = paper("Mouhcine et al. 2005, ApJ 633, 810 (halos of spiral galaxies: NGC 253)", "https://arxiv.org/abs/astro-ph/0510253");
const MUTABAZI = paper("Mutabazi et al. 2014, MNRAS 439, 3666 (the Norma cluster and the Great Attractor)", "https://arxiv.org/abs/1401.7478");
const MIESKE = paper("Mieske, Hilker & Infante 2005, A&A 438, 103 (Hydra 41.2 Mpc, Centaurus 45.3 Mpc)", "https://arxiv.org/abs/astro-ph/0503647");
const PERSEUS = paper("Euclid Collaboration 2025 (Perseus cluster at 72 Mpc, in the Perseus–Pisces supercluster)", "https://arxiv.org/abs/2512.01489");
const COMA = paper("Scolnic et al. 2025 (distance to the Coma cluster, under 100 Mpc)", "https://arxiv.org/abs/2409.14546");
const CARTER = paper("Carter et al. 2008, ApJS 176, 424 (the HST/ACS Coma Cluster Survey)", "https://arxiv.org/abs/0801.3745");
const SHAPLEY = paper("Di Gennaro et al. 2018 (the Shapley Concentration, mean redshift 0.048)", "https://arxiv.org/abs/1807.06904");
export const TULLY = paper("Tully et al. 2014, Nature 513, 71 (The Laniakea supercluster of galaxies)", "https://arxiv.org/abs/1409.0880");
export const OPENNGC = paper("OpenNGC by Mattia Verga (CC BY-SA 4.0)", "https://github.com/mattiaverga/OpenNGC");

const DRAWN = "The position, size and tilt are real; the arms and dust are an illustration. From far away it is drawn larger so you can see it.";
const LEAN = "The position, size and slant are real, but which edge is nearer to us is a guess. The arms and dust are an illustration.";
const NEAR_M31 = "The direction is real. How far it is in front of or behind Andromeda is uncertain, so it is drawn beside it.";

export const GROUP = [
  {
    id: "local-group", name: "Local Group", aliases: ["our group of galaxies"], kind: "region", type: "Group of galaxies",
    facts: [
      "The Local Group is our own small family of galaxies.",
      "Andromeda, the Milky Way and Triangulum are its three largest members. Most of the others are dwarf galaxies.",
    ],
    sources: [MCC, messier(33, "Triangulum Galaxy")],
  },
  {
    id: "andromeda-galaxy", name: "Andromeda Galaxy", aliases: ["M31", "Messier 31", "NGC 224"], kind: "galaxy", type: "Spiral galaxy",
    l: 121.17, b: -21.57, mpc: 0.761, disc: [10.6847, 41.2690, 35, -77, 89], big: 4,
    look: { ring: 1, pitch: 6.5, bulge: 1.1, gain: 1.15, seed: 3 },
    facts: [
      "Andromeda is the nearest major galaxy to the Milky Way.",
      "You can see it without a telescope from a dark place. In the sky it is about six times as wide as the full Moon.",
    ],
    note: DRAWN, sources: [LI, SIDES, messier(31, "Andromeda Galaxy"), OPENNGC],
  },
  {
    id: "triangulum-galaxy", name: "Triangulum Galaxy", aliases: ["M33", "Messier 33", "NGC 598"], kind: "galaxy", type: "Spiral galaxy",
    l: 133.61, b: -31.33, mpc: 0.84, disc: [23.4621, 30.6602, 23, 54, 31], big: 4,
    look: { pitch: 3, bulge: 0.15, warm: 0.6, gain: 1.1, seed: 8 },
    facts: [
      "Triangulum is the third-largest galaxy in the Local Group, about half the size of the Milky Way.",
      "It makes new stars much faster than Andromeda does. One of its star nurseries, NGC 604, is among the largest in the Local Group.",
    ],
    note: LEAN, sources: [BREUVAL, messier(33, "Triangulum Galaxy"), OPENNGC],
  },
  {
    id: "m32", name: "M32", aliases: ["Messier 32", "NGC 221"], kind: "satellite", type: "Compact elliptical galaxy",
    l: 121.15, b: -21.98, mpc: 0.805, beside: "andromeda-galaxy", r: 0.0035,
    facts: ["M32 is a small, dense companion of the Andromeda Galaxy.", "Its ultraviolet light comes from old stars that are burning helium."],
    note: NEAR_M31, sources: [MCC, messier(32, "M32"), OPENNGC],
  },
  {
    id: "m110", name: "M110", aliases: ["Messier 110", "NGC 205"], kind: "satellite", type: "Elliptical galaxy",
    l: 120.72, b: -21.14, mpc: 0.824, beside: "andromeda-galaxy", r: 0.007,
    facts: ["M110 is a companion of the Andromeda Galaxy with about 10 billion stars.", "It is an elliptical galaxy, but it may hold some young blue stars near its centre."],
    note: NEAR_M31, sources: [MCC, messier(110, "M110"), OPENNGC],
  },
];

// แคระในกลุ่มท้องถิ่น: [id, ชื่อ, ชื่ออื่น, l, b, kpc (McConnachie 2012), กลุ่มดาว, แบบ (i = ไร้รูปแบบ, s = ทรงกลม, t = กึ่งกลางสองแบบ, e = รี), บริวารของ, ความเด่น]
export const DWARFS = [
  ["ngc-6822", "NGC 6822", ["Barnard's Galaxy"], 25.34, -18.4, 459, "Sagittarius", "i", null, 1.2],
  ["ic-10", "IC 10", [], 118.96, -3.33, 794, "Cassiopeia", "i", null, 1.2],
  ["ic-1613", "IC 1613", [], 129.74, -60.58, 755, "Cetus", "i", null, 1.2],
  ["wlm", "WLM", ["Wolf-Lundmark-Melotte"], 75.86, -73.62, 933, "Cetus", "i", null, 1.1],
  ["ngc-185", "NGC 185", [], 120.79, -14.48, 617, "Cassiopeia", "e", "Andromeda", 0.9],
  ["ngc-147", "NGC 147", [], 119.82, -14.25, 676, "Cassiopeia", "e", "Andromeda", 0.9],
  ["pegasus-dwarf", "Pegasus Dwarf", ["Pegasus dIrr"], 94.8, -43.5, 920, "Pegasus", "i", null, 0.8],
  ["fornax-dwarf", "Fornax Dwarf", [], 237.1, -65.7, 147, "Fornax", "s", "the Milky Way", 0.7],
  ["leo-dwarf-a", "Leo A", ["Leo III"], 196.9, 52.4, 798, "Leo", "i", null, 0.7],
  ["leo-dwarf-1", "Leo I", ["Leo 1"], 225.99, 49.11, 254, "Leo", "s", "the Milky Way", 0.6],
  ["cetus-dwarf", "Cetus Dwarf", [], 101.5, -72.9, 755, "Cetus", "s", null, 0.6],
  ["sculptor-dwarf", "Sculptor Dwarf", [], 287.5, -83.2, 86, "Sculptor", "s", "the Milky Way", 0.5],
  ["leo-dwarf-2", "Leo II", ["Leo 2"], 220.2, 67.2, 233, "Leo", "s", "the Milky Way", 0.5],
  ["phoenix-dwarf", "Phoenix Dwarf", [], 272.2, -68.9, 415, "Phoenix", "t", null, 0.5],
  ["tucana-dwarf", "Tucana Dwarf", [], 322.9, -47.4, 887, "Tucana", "s", null, 0.5],
  ["draco-dwarf", "Draco Dwarf", [], 86.4, 34.7, 76, "Draco", "s", "the Milky Way", 0.4],
  ["sextans-dwarf", "Sextans Dwarf", [], 243.5, 42.3, 86, "Sextans", "s", "the Milky Way", 0.4],
];

const CLUSTER_NOTE = "The points are real galaxies from the OpenNGC catalogue. Their depth inside the cluster is an illustration.";
const FAR_NOTE = "The glow marks where the cluster is; it is not a picture of it.";

export const COSMOS = [
  {
    id: "nearby-galaxies", name: "Nearby galaxies", aliases: ["galaxies near us", "local universe"], kind: "region", type: "Region around the Local Group",
    span: "5 to 100 million light-years",
    facts: [
      "The coloured points are real galaxies. Orange ones hold mostly old stars; blue ones are still making many new stars.",
      "Galaxies are not spread evenly. They gather in groups, clusters and long threads.",
    ],
    note: "Most distances come from how fast each galaxy moves away from us, so they are approximate.",
    sources: [OPENNGC],
  },
  {
    id: "laniakea", name: "Laniakea", aliases: ["Laniakea Supercluster", "our supercluster"], kind: "region", type: "Supercluster of galaxies",
    rows: [
      { key: "size", label: "Size", value: "About 520 million light-years across", note: "160 Mpc" },
      { key: "mass", label: "Mass", value: "About 10¹⁷ Suns" },
    ],
    facts: [
      "Laniakea is our home supercluster. Inside it, galaxies drift towards the same place, once the expansion of the universe is taken out.",
      "Gold lines flow inside Laniakea. Blue lines flow towards our neighbours. The bright blue points are the Milky Way's own path.",
    ],
    note: "The clusters and galaxies are in their real places. The flow lines and the edge are an illustration based on the paper's description.",
    sources: [TULLY, OPENNGC],
  },
  {
    id: "virgo-cluster", name: "Virgo Cluster", aliases: ["M87", "Messier 87", "Virgo A"], kind: "cluster", type: "Cluster of galaxies",
    l: 283.78, b: 74.49, mpc: 16.5, r: 9, mass: 1.1, home: true,
    facts: [
      "The Virgo Cluster holds about 2,000 galaxies.",
      "Its main galaxy, M87, has a giant black hole that drives a jet moving at nearly the speed of light.",
    ],
    note: CLUSTER_NOTE, sources: [BLAKE, messier(87, "M87"), OPENNGC],
  },
  {
    id: "fornax-cluster", name: "Fornax Cluster", aliases: ["NGC 1399"], kind: "cluster", type: "Cluster of galaxies",
    l: 236.72, b: -53.64, mpc: 20, r: 6,
    facts: ["Fornax is a small, compact cluster in the southern sky.", "After Virgo, it is the richest gathering of early-type (elliptical-like) galaxies this close to us."],
    note: CLUSTER_NOTE, sources: [BLAKE, JORDAN, OPENNGC],
  },
  {
    id: "whirlpool-galaxy", name: "Whirlpool Galaxy", aliases: ["M51", "Messier 51", "NGC 5194"], kind: "galaxy", type: "Spiral galaxy",
    l: 104.85, b: 68.56, mpc: 8.58, disc: [202.4696, 47.1952, 163, 22, 6.9],
    look: { pitch: 3.1, bulge: 0.6, blue: 1.3, dust: 0.9, seed: 5 },
    facts: ["Its two bold arms are factories for new stars.", "A small companion galaxy, NGC 5195, is passing behind it and pulls on one of the arms."],
    note: LEAN, sources: [M51, messier(51, "Whirlpool Galaxy"), OPENNGC],
  },
  {
    id: "sombrero-galaxy", name: "Sombrero Galaxy", aliases: ["M104", "Messier 104", "NGC 4594"], kind: "galaxy", type: "Galaxy with a large bulge",
    l: 298.46, b: 51.15, mpc: 9.55, disc: [189.9976, -11.6231, 90, 84, 4.3], view: 9,
    look: { arms: 1, pitch: 1, ring: 1.6, ringR: 0.72, bulge: 0.42, round: 6, warm: 1.4, blue: 0.1, dust: 0.9, seed: 11, tall: 0.6, flat: 1.5 },
    facts: ["We see it almost edge-on: a bright bulge with a dark band of dust, like a wide hat.", "It has about 2,000 globular clusters, roughly ten times as many as the Milky Way."],
    note: LEAN, sources: [M104, messier(104, "Sombrero Galaxy"), OPENNGC],
  },
  {
    id: "pinwheel-galaxy", name: "Pinwheel Galaxy", aliases: ["M101", "Messier 101", "NGC 5457"], kind: "galaxy", type: "Spiral galaxy",
    l: 102.04, b: 59.77, mpc: 6.7, disc: [210.8023, 54.3490, 28, 18, 12],
    look: { arms: 3, pitch: 2.6, bulge: 0.2, warm: 0.6, blue: 1.4, dust: 0.6, seed: 14 },
    facts: ["The Pinwheel is about 170,000 light-years across, nearly twice as wide as the Milky Way.", "It is thought to hold at least a trillion stars."],
    note: LEAN, sources: [FREEDMAN, messier(101, "Pinwheel Galaxy"), OPENNGC],
  },
  {
    id: "bodes-galaxy", name: "Bode's Galaxy", aliases: ["M81", "Messier 81", "NGC 3031"], kind: "galaxy", type: "Spiral galaxy",
    l: 142.09, b: 40.9, mpc: 3.63, disc: [148.8882, 69.0653, 157, 59, 10.8],
    look: { pitch: 4, bulge: 1.2, round: 13, warm: 1.2, dust: 0.7, seed: 17 },
    facts: ["It is one of the brightest galaxies in the night sky.", "The black hole at its centre has the mass of about 70 million Suns, some 15 times more than the Milky Way's."],
    note: LEAN, sources: [FREEDMAN, messier(81, "Bode's Galaxy"), OPENNGC],
  },
  {
    id: "centaurus-a", name: "Centaurus A", aliases: ["NGC 5128"], kind: "galaxy", type: "Elliptical galaxy with a dust band",
    l: 309.52, b: 19.42, mpc: 3.8, disc: [201.3651, -43.0191, 122, 75, 12.9], view: 14,
    look: { arms: 1, pitch: 0.5, bulge: 0.5, round: 5.2, warm: 0.1, blue: 0.25, dust: 1.5, seed: 21, tall: 1, flat: 1.12 },
    facts: ["Centaurus A is so close that astronomers have measured its distance in five different ways using its own stars.", "A dark, dusty band crosses its bright round body."],
    note: LEAN, sources: [HARRIS, OPENNGC],
  },
  {
    id: "sculptor-galaxy", name: "Sculptor Galaxy", aliases: ["NGC 253", "Silver Coin Galaxy"], kind: "galaxy", type: "Starburst spiral galaxy",
    l: 97.36, b: -87.96, mpc: 3.5, disc: [11.888, -25.2882, 53, -78, 13.4],
    look: { pitch: 3.6, bulge: 0.5, blue: 1.2, dust: 1.3, bar: 0.8, seed: 25 },
    facts: ["It is a classic starburst galaxy: it is making new stars at an unusually high rate.", "It is the main galaxy of the nearby Sculptor group."],
    note: DRAWN, sources: [MUTLU, SIDES, MOUHCINE, OPENNGC],
  },
  {
    id: "great-attractor", name: "Great Attractor", aliases: ["Norma Cluster", "Abell 3627", "ACO 3627"], kind: "cluster", type: "Region of strong gravity",
    label: "Great Attractor (Norma)", l: 325.33, b: -7.26, mpc: 67, r: 14, mass: 11, home: true,
    facts: ["Galaxies for hundreds of millions of light-years around drift towards this region, including ours.", "The Norma Cluster is the richest cluster found there. Dust in the Milky Way's disc hides much of the area from view."],
    note: "The marker is the Norma Cluster. Its distance comes from its corrected speed of 5,026 km/s, taking 75 km/s for every megaparsec.",
    sources: [MUTABAZI, TULLY],
  },
  {
    id: "centaurus-cluster", name: "Centaurus Cluster", aliases: ["Abell 3526"], kind: "cluster", type: "Cluster of galaxies",
    l: 302.4, b: 21.56, mpc: 45.3, r: 10, mass: 2.5, home: true,
    facts: ["This cluster lies in the direction of the Great Attractor, but much closer to us.", "Its distance was measured from how grainy the light of its galaxies looks."],
    note: FAR_NOTE, sources: [MIESKE],
  },
  {
    id: "hydra-cluster", name: "Hydra Cluster", aliases: ["Abell 1060"], kind: "cluster", type: "Cluster of galaxies",
    l: 269.6, b: 26.49, mpc: 41.2, r: 10, mass: 1.8, home: true,
    facts: ["Hydra is a neighbour of the Centaurus Cluster.", "It moves about 1,200 km/s faster than the expansion of the universe alone would explain."],
    note: FAR_NOTE, sources: [MIESKE],
  },
  {
    id: "perseus-cluster", name: "Perseus Cluster", aliases: ["Abell 426", "NGC 1275"], kind: "cluster", type: "Cluster of galaxies",
    l: 150.58, b: -13.26, mpc: 72, r: 12, mass: 7,
    facts: ["Perseus is one of the nearest massive clusters.", "It belongs to the Perseus–Pisces supercluster, a neighbour of Laniakea."],
    note: CLUSTER_NOTE, sources: [PERSEUS, CARTER, TULLY, OPENNGC],
  },
  {
    id: "coma-cluster", name: "Coma Cluster", aliases: ["Abell 1656"], kind: "cluster", type: "Cluster of galaxies",
    l: 58.09, b: 87.96, mpc: 98.5, r: 14, mass: 8,
    facts: ["Coma and Perseus are the nearest clusters that are both rich and dense.", "Its exact distance matters: it is used to test how fast the universe expands."],
    note: CLUSTER_NOTE, sources: [COMA, CARTER, OPENNGC],
  },
  {
    id: "shapley-supercluster", name: "Shapley Supercluster", aliases: ["Shapley Concentration", "Abell 3558"], kind: "cluster", type: "Supercluster of galaxies",
    l: 312, b: 30.7, mpc: 192, r: 24, mass: 30,
    facts: ["Shapley is the richest and most massive gathering of galaxy clusters in the local universe.", "It lies far behind the Great Attractor, outside Laniakea."],
    note: "Its distance comes from its average redshift of 0.048, taking 75 km/s for every megaparsec.", sources: [SHAPLEY],
  },
];

// แรงดึงอื่นที่ใช้ปั้นเส้นไหลเท่านั้น (ภาพประกอบ ไม่ใช่จุดหมาย): [l, b, ล้านปีแสง, น้ำหนัก, ในบ้านเรา]
export const PULLS = [[332.4, -23.6, 200, 1, true], [136.6, -25.1, 220, 3.5, false], [31.6, 44.5, 500, 12, false]];
