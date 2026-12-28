// จุดหมายเพิ่มของชั้นนอก (2026-12-28): กาแล็กซีเด่นใกล้เรา กาแล็กซีชนกัน กระจุกไกล ที่ว่าง และแคระในกลุ่มท้องถิ่น
// disc = [RA, Dec, มุมแกนยาว, เอียง, รัศมีลิปดา] จาก OpenNGC; mpc = ระยะในแหล่งอ้างอิง; look = ลวดลาย (ภาพประกอบ ดู spiral.js)
const paper = (label, url) => ({ label, url });
const wiki = (page, what = "distance, description") => paper(`Wikipedia: ${page.replace(/_/g, " ")} (${what})`, `https://en.wikipedia.org/wiki/${encodeURIComponent(page)}`);
const messier = (n, name) => paper(`NASA Science: Messier ${n} (${name})`, `https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-${n}/`);
const OPENNGC = paper("OpenNGC by Mattia Verga (CC BY-SA 4.0)", "https://github.com/mattiaverga/OpenNGC");
const KEY = paper("Freedman et al. 2001, ApJ 553, 47 (Hubble Key Project Cepheid distances)", "https://arxiv.org/abs/astro-ph/0012376");
const LEAN = "The position, size and slant are real, but which edge is nearer to us is a guess. The arms and dust are an illustration.";
const gal = (id, name, aliases, type, l, b, mpc, disc, look, facts, sources, more = {}) => ({ id, name, aliases, kind: "galaxy", type, l, b, mpc, disc, look, facts, note: LEAN, sources: [...sources, OPENNGC], minor: true, ...more });

export const COSMOS_MORE = [
  gal("ngc-300", "NGC 300", ["Caldwell 70"], "Spiral galaxy", 299.21, -79.42, 2, [13.7228, -37.6844, 114, 49, 9.7], { pitch: 2.8, bulge: 0.12, warm: 0.6, blue: 1.4, dust: 0.5, seed: 31 },
    ["One of the closest spirals outside the Local Group. It looks a lot like the Triangulum Galaxy.", "Its star births are spread all over the disc."], [KEY, wiki("NGC_300", "description")]),
  gal("cigar-galaxy", "Cigar Galaxy", ["M82", "Messier 82", "NGC 3034"], "Starburst galaxy", 141.41, 40.57, 3.53, [148.9697, 69.6794, 66, 80, 5.5], { arms: 1, pitch: 0.6, bulge: 0.55, round: 7, warm: 1.2, blue: 0.5, dust: 1.5, seed: 33, tall: 0.4 },
    ["It makes new stars about ten times faster than the Milky Way does.", "So many of them explode that hot gas streams out of the galaxy above and below. The red cones show it."], [wiki("Messier_82"), messier(82, "Cigar Galaxy")], { view: 12, wind: 0xff4a4a }),
  gal("ic-342", "IC 342", ["Hidden Galaxy", "Caldwell 5"], "Spiral galaxy", 138.17, 10.58, 3.28, [56.7021, 68.0964, 0, 19, 9.9], { arms: 3, pitch: 2.8, bulge: 0.35, warm: 0.8, blue: 1.2, dust: 0.8, seed: 35 },
    ["It would be one of the brightest galaxies in our sky, but dust in the Milky Way hides most of its light."], [wiki("IC_342")]),
  gal("black-eye-galaxy", "Black Eye Galaxy", ["M64", "Messier 64", "NGC 4826", "Evil Eye Galaxy"], "Spiral galaxy", 315.68, 84.42, 5.3, [194.1818, 21.683, 114, 58, 5.3], { pitch: 5, bulge: 1.1, round: 9, warm: 1.4, blue: 0.4, dust: 0.9, ring: 0.9, ringR: 0.2, seed: 37 },
    ["A thick band of dust close to its bright centre looks like a black eye.", "Its outer gas turns the opposite way from its stars, probably because it swallowed a smaller galaxy."], [wiki("Black_Eye_Galaxy"), messier(64, "Black Eye Galaxy")]),
  gal("m94", "Messier 94", ["M94", "NGC 4736", "Cat's Eye Galaxy", "Croc's Eye Galaxy"], "Spiral galaxy with a ring", 123.36, 76.01, 4.9, [192.7211, 41.1204, 105, 31, 5.6], { pitch: 5.5, bulge: 1, round: 14, ring: 2.2, ringR: 0.26, warm: 0.8, blue: 1.2, dust: 0.5, seed: 39 },
    ["Around its centre runs a bright ring where new stars are born at a fast pace."], [wiki("Messier_94"), messier(94, "spiral galaxy")]),
  gal("m106", "Messier 106", ["M106", "NGC 4258"], "Spiral galaxy", 138.32, 68.84, 7.58, [184.7396, 47.304, 150, 67, 8.5], { pitch: 3, bulge: 0.8, blue: 1.1, dust: 0.9, seed: 41 },
    ["Clouds of water vapour circle the black hole in its centre. By timing them, astronomers measured the distance to this galaxy very exactly.", "That makes it a ruler for measuring the rest of the universe."], [paper("Reid, Pesce & Riess 2019, ApJL 886, L27 (NGC 4258 distance: 7.576 Mpc)", "https://arxiv.org/abs/1908.05625"), messier(106, "spiral galaxy")]),
  gal("whale-galaxy", "Whale Galaxy", ["NGC 4631", "Caldwell 32"], "Spiral galaxy seen edge-on", 142.81, 84.22, 7.4, [190.5334, 32.5415, 86, 87, 7.2], { arms: 1, pitch: 1.2, bulge: 0.12, warm: 0.6, blue: 1.6, dust: 0.9, seed: 43 },
    ["We see this galaxy from the side. One end is thicker than the other, so it looks like a whale."], [wiki("NGC_4631")], { view: 10 }),
  gal("fireworks-galaxy", "Fireworks Galaxy", ["NGC 6946", "Caldwell 12"], "Spiral galaxy", 95.72, 11.67, 7.72, [308.718, 60.1539, 52, 18, 5.7], { arms: 4, pitch: 2.4, bulge: 0.25, warm: 0.7, blue: 1.4, dust: 0.7, seed: 45 },
    ["Ten supernovae have been seen here in about a century. The Milky Way has one or two per century."], [paper("Anand, Rizzi & Tully 2018, AJ 156, 105 (NGC 6946 distance: 7.72 Mpc)", "https://arxiv.org/abs/1807.05229"), wiki("NGC_6946", "supernovae")]),
  gal("sunflower-galaxy", "Sunflower Galaxy", ["M63", "Messier 63", "NGC 5055"], "Spiral galaxy", 106, 74.29, 9, [198.9555, 42.0293, 103, 54, 5.9], { arms: 5, pitch: 3.6, bulge: 0.7, warm: 1.1, blue: 0.9, dust: 1.1, seed: 47 },
    ["Instead of two great arms it has many short pieces, like the petals of a sunflower."], [wiki("Messier_63"), messier(63, "Sunflower Galaxy")]),
  gal("ngc-891", "NGC 891", ["Silver Sliver Galaxy", "Caldwell 23"], "Spiral galaxy seen edge-on", 140.38, -17.41, 9.2, [35.6392, 42.3491, 22, 88, 6.5], { pitch: 3.6, bar: 0.6, bulge: 0.8, warm: 1.2, blue: 0.7, dust: 1.7, seed: 49 },
    ["Astronomers think the Milky Way would look much like this from the side: a thin bright disc cut by a dark band of dust."], [wiki("NGC_891")], { view: 3 }),
  gal("m74", "Phantom Galaxy", ["M74", "Messier 74", "NGC 628"], "Spiral galaxy", 138.62, -45.71, 9.8, [24.174, 15.7837, 87, 20, 5.2], { arms: 2, pitch: 3.2, bulge: 0.35, warm: 0.7, blue: 1.4, dust: 0.9, seed: 51 },
    ["We look straight down on its two neat arms, which makes it a textbook spiral.", "Its surface is so faint that it is the hardest Messier object to spot. That is why it is called the Phantom."], [wiki("Messier_74"), messier(74, "spiral galaxy")]),
  gal("m66", "Messier 66", ["M66", "NGC 3627", "Leo Triplet"], "Spiral galaxy", 241.96, 64.42, 10.05, [170.0623, 12.9915, 168, 66, 4.6], { pitch: 2.6, bar: 0.7, bulge: 0.6, blue: 1.2, dust: 1.2, seed: 53 },
    ["The largest of the three galaxies of the Leo Triplet. The pull of its neighbours has bent its arms."], [KEY, messier(66, "Leo Triplet")]),
  gal("needle-galaxy", "Needle Galaxy", ["NGC 4565", "Caldwell 38"], "Spiral galaxy seen edge-on", 230.76, 86.44, 12, [189.0866, 25.9877, 135, 88, 7.9], { pitch: 3.8, bar: 0.8, bulge: 0.9, warm: 1.2, blue: 0.7, dust: 1.4, seed: 55 },
    ["This giant spiral happens to lie almost exactly edge-on to us, so it looks as thin as a needle."], [wiki("NGC_4565")], { view: 3 }),
  gal("m77", "Messier 77", ["M77", "NGC 1068", "Squid Galaxy", "Cetus A"], "Active spiral galaxy", 172.1, -51.93, 14.4, [40.6696, -0.0133, 73, 32, 3.5], { arms: 3, pitch: 4, bulge: 1.3, round: 18, warm: 1, blue: 1.1, dust: 0.9, seed: 57 },
    ["Its centre holds a hungry black hole hidden behind a ring of dust.", "In 2022 scientists traced ghostly particles called neutrinos back to this galaxy."], [wiki("Messier_77"), messier(77, "Cetus A")]),
  gal("ngc-7331", "NGC 7331", ["Caldwell 30", "Deer Lick Group"], "Spiral galaxy", 93.72, -20.72, 14.72, [339.2667, 34.4155, 170, 69, 4.6], { pitch: 4.4, bulge: 0.9, warm: 1.2, blue: 0.9, dust: 1.2, seed: 59 },
    ["It is similar to the Milky Way in size and shape, though it seems to have no bar across its centre."], [KEY, wiki("NGC_7331", "description")]),
  gal("m100", "Messier 100", ["M100", "NGC 4321"], "Spiral galaxy", 271.14, 76.9, 15.21, [185.7285, 15.8218, 108, 23, 3.7], { arms: 2, pitch: 3, bulge: 0.55, warm: 0.9, blue: 1.3, dust: 0.9, seed: 61 },
    ["One of the brightest spirals of the Virgo Cluster.", "In 1993 its picture proved that the Hubble telescope's blurred vision had been repaired."], [KEY, messier(100, "spiral galaxy")]),
  gal("m87", "M87", ["Messier 87", "NGC 4486", "Virgo A", "M87*", "Powehi"], "Giant elliptical galaxy", 283.78, 74.49, 16.5, [187.7059, 12.3911, 153, 21, 4.2], { arms: 1, pitch: 0.5, bulge: 0.3, round: 5.2, warm: 0.02, blue: 0, dust: 0, seed: 63, tall: 1, flat: 1.1 },
    ["In 2019 the black hole at its centre became the first one ever photographed. It weighs about 6.5 billion Suns.", "The black hole shoots out a jet of particles about 5,000 light-years long, at nearly the speed of light."],
    [paper("Blakeslee et al. 2009, ApJ 694, 556 (Virgo Cluster: 16.5 Mpc)", "https://arxiv.org/abs/0901.1138"), paper("Event Horizon Telescope 2019, ApJL 875, L1 (first image of a black hole, M87*)", "https://arxiv.org/abs/1906.11238"), messier(87, "M87")],
    { view: 20, jet: 0x9fc4ff, note: "The position and size are real. The jet is drawn longer than it is, so you can see it." }),
  gal("ngc-1365", "Great Barred Spiral Galaxy", ["NGC 1365"], "Barred spiral galaxy", 237.96, -54.6, 17.95, [53.4015, -36.1404, 20, 57, 5.6], { arms: 2, pitch: 1.9, bar: 1, bulge: 0.75, warm: 0.8, blue: 1.4, dust: 1.1, seed: 65 },
    ["A long straight bar of stars runs through its middle, and one sweeping arm starts at each end.", "It is about twice as wide as the Milky Way."], [KEY, wiki("NGC_1365", "size, shape")]),
  gal("ngc-1300", "NGC 1300", [], "Barred spiral galaxy", 208.17, -55.22, 18.8, [49.9212, -19.4114, 101, 48, 3.1], { arms: 2, pitch: 1.7, bar: 1, bulge: 0.55, warm: 0.8, blue: 1.3, dust: 1, seed: 67 },
    ["The model example of a barred spiral. Hubble's picture of it is one of the largest ever made of a whole galaxy."], [wiki("NGC_1300")]),
  gal("antennae-galaxies", "Antennae Galaxies", ["NGC 4038", "NGC 4039", "Caldwell 60", "Caldwell 61"], "Two galaxies colliding", 286.96, 42.45, 22, [180.472, -18.877, 80, 47, 2.6], { arms: 1, pitch: 1.6, bulge: 0.35, warm: 1, blue: 1.6, dust: 1.6, seed: 69 },
    ["Two spirals began to crash into each other a few hundred million years ago. In the end they will become one galaxy.", "Gravity has thrown out two long tails of stars that look like the feelers of an insect. The Milky Way and Andromeda may meet in a similar way."],
    [paper("Schweizer et al. 2008, AJ 136, 1482 (distance to the Antennae: 22 Mpc)", "https://arxiv.org/abs/0807.3955"), wiki("Antennae_Galaxies", "history")],
    { note: "The position and size are real. The two bodies and their tails are an illustration.", view: 40, mates: [{ x: 0.34, y: -0.1, z: 0.36, r: 0.72, tilt: 0.9, look: { arms: 1, pitch: 1.4, bulge: 0.4, warm: 1, blue: 1.6, dust: 1.6, seed: 71 } }], tails: true, wide: 2.6 }),
  gal("stephans-quintet", "Stephan's Quintet", ["Hickson 92", "HCG 92", "NGC 7318", "NGC 7319"], "Compact group of galaxies", 93.27, -20.99, 90, [338.997, 33.966, 112, 45, 0.95], { arms: 2, pitch: 2, bar: 0.6, bulge: 0.8, warm: 1, blue: 1.2, dust: 1.1, seed: 73 },
    ["Four of these galaxies are dancing around each other so closely that they pull each other apart.", "The fifth, NGC 7320, only seems to belong to them. It is about seven times closer to us and is not drawn here."],
    [wiki("Stephan's_Quintet"), paper("ESA/Webb: Stephan's Quintet (2022)", "https://esawebb.org/images/weic2208a/")],
    { note: "The position is real. The four galaxies are drawn as an illustration.", view: 48, wide: 2.3, mates: [
      { x: 1.15, y: 0.1, z: -0.75, r: 0.85, tilt: 0.5, look: { arms: 2, pitch: 2.2, bar: 0.8, bulge: 0.9, warm: 1.1, blue: 0.8, dust: 1.2, seed: 75 } },
      { x: -0.35, y: 0.05, z: 0.32, r: 0.6, tilt: 0.2, look: { arms: 1, pitch: 0.5, bulge: 0.6, round: 5, warm: 0.05, blue: 0, dust: 0, tall: 1, flat: 1.1, seed: 77 } },
      { x: -0.75, y: -0.1, z: 1.35, r: 0.45, tilt: 0.1, look: { arms: 1, pitch: 0.5, bulge: 0.6, round: 5, warm: 0.05, blue: 0, dust: 0, tall: 1, flat: 1.05, seed: 79 } }] }),
  // ---- กระจุกไกลและที่ว่าง ----
  { id: "leo-cluster", name: "Leo Cluster", aliases: ["Abell 1367"], kind: "cluster", type: "Cluster of galaxies", l: 234.29, b: 72.99, mpc: 92, r: 11, mass: 0,
    facts: ["Together with the Coma Cluster it forms the Coma Supercluster, one of the nearest superclusters to ours.", "Both are part of the Great Wall, a sheet of galaxies hundreds of millions of light-years long."], note: "The glow marks where the cluster is; it is not a picture of it.", sources: [wiki("Leo_Cluster"), wiki("Great_Wall_(astronomy)", "the wall")] },
  { id: "hercules-cluster", name: "Hercules Cluster of Galaxies", label: "Hercules Cluster", aliases: ["Abell 2151"], kind: "cluster", type: "Cluster of galaxies", l: 31.59, b: 44.55, mpc: 153, r: 13, mass: 0,
    facts: ["This cluster is still coming together. It has many spirals, and several of them are colliding.", "It belongs to the Hercules Superclusters, far outside Laniakea."], note: "The glow marks where the cluster is; it is not a picture of it.", sources: [wiki("Hercules_Cluster")] },
  { id: "local-void", name: "Local Void", aliases: ["empty space", "cosmic void"], kind: "void", type: "Region with almost no galaxies", l: 47, b: 11, mpc: 20, r: 50,
    facts: ["Right next to the Local Group begins a region at least 150 million light-years wide with hardly any galaxies in it.", "Matter flows out of it on all sides, because the denser regions around it pull harder. That pushes our galaxy along too."],
    note: "The bubble shows roughly where the void is. Its true shape is irregular.", sources: [paper("Tully et al. 2019, ApJ 880, 24 (Cosmicflows-3: cosmography of the Local Void)", "https://arxiv.org/abs/1905.08329")] },
];

// แคระเพิ่ม (McConnachie 2012) รูปแบบเดียวกับ DWARFS
export const DWARFS_MORE = [
  ["sagittarius-dwarf", "Sagittarius Dwarf", ["Sgr dSph", "Sagittarius Dwarf Spheroidal"], 5.6, -14.2, 26, "Sagittarius", "s", "the Milky Way", 0.8],
  ["ursa-minor-dwarf", "Ursa Minor Dwarf", ["UMi Dwarf"], 105, 44.8, 76, "Ursa Minor", "s", "the Milky Way", 0.4],
  ["carina-dwarf", "Carina Dwarf", [], 260.1, -22.2, 105, "Carina", "s", "the Milky Way", 0.4],
  ["canes-venatici-1", "Canes Venatici I", [], 74.3, 79.8, 218, "Canes Venatici", "s", "the Milky Way", 0.3],
  ["andromeda-1", "Andromeda I", ["And I"], 121.7, -24.8, 744, "Andromeda", "s", "Andromeda", 0.5],
  ["andromeda-2", "Andromeda II", ["And II"], 128.9, -29.2, 652, "Pisces", "s", "Andromeda", 0.5],
  ["andromeda-3", "Andromeda III", ["And III"], 119.4, -26.3, 748, "Andromeda", "s", "Andromeda", 0.4],
  ["andromeda-6", "Andromeda VI", ["And VI", "Pegasus Dwarf Spheroidal"], 106, -36.3, 783, "Pegasus", "s", "Andromeda", 0.4],
  ["andromeda-7", "Andromeda VII", ["And VII", "Cassiopeia Dwarf"], 109.5, -9.9, 762, "Cassiopeia", "s", "Andromeda", 0.5],
  ["aquarius-dwarf", "Aquarius Dwarf", ["DDO 210"], 34, -31.3, 1072, "Aquarius", "t", null, 0.5],
  ["sagittarius-irregular", "Sagittarius Dwarf Irregular", ["SagDIG"], 21.1, -16.3, 1067, "Sagittarius", "i", null, 0.5],
  ["ngc-3109", "NGC 3109", [], 262.1, 23.1, 1300, "Hydra", "i", null, 1],
  ["antlia-dwarf", "Antlia Dwarf", [], 263.1, 22.3, 1349, "Antlia", "t", null, 0.5],
  ["sextans-a", "Sextans A", ["DDO 75"], 246.1, 39.9, 1432, "Sextans", "i", null, 0.8],
  ["sextans-b", "Sextans B", ["DDO 70"], 233.2, 43.8, 1426, "Sextans", "i", null, 0.8],
];
