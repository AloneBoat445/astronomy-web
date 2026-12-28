// จุดหมายเพิ่มของชั้น Milky Way (2026-12-28): เนบิวลา กระจุกดาว ดาวสุดขั้ว ดาวเคราะห์ไกล แขนกังหัน สสารมืด
// ra/dec = องศา (J2000), kpc = ระยะในแหล่งอ้างอิง (1 kpc = 3,261.56 ปีแสง); ไม่มี kpc = ใช้ ly ที่แหล่งอ้างอิงบอกตรง ๆ
// ตำแหน่ง: SIMBAD / แคตตาล็อกของ Stellarium; ดาวเคราะห์: NASA Exoplanet Archive ผ่าน Stellarium
const wiki = (page, what = "position, distance, size") => ({ label: `Wikipedia: ${page.replace(/_/g, " ")} (${what})`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page)}` });
const messier = (n, name) => ({ label: `NASA Science: Messier ${n} (${name})`, url: `https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-${n}/` });
const arxiv = (id, label) => ({ label, url: `https://arxiv.org/abs/${id}` });
const archive = (host) => ({ label: `NASA Exoplanet Archive: ${host}`, url: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(host)}` });
const KUHN = arxiv("1807.02115", "Kuhn et al. 2019, ApJ 870, 32 (Gaia distances to young star clusters)");
const BAUM = arxiv("2105.09526", "Baumgardt & Vasiliev 2021, MNRAS (globular cluster distances)");
const DR4 = { label: "ESA: Gaia's data release 4 reveals 23 dormant black holes (2026)", url: "https://www.esa.int/media/about-us/directorates/science/gaia/gaia-s-new-data-release-reveals-23-dormant-black-holes" };
const CLOUD = "The cloud's shape is an illustration, not a survey map.";
const BIG = "Drawn far larger than its real size, so you can see it.";
const BALL = "The stars are placed at random to match the cluster's shape. They are not a catalogue.";
const LY = 3261.56;
const round = (v) => { const p = 10 ** (Math.floor(Math.log10(v)) - 2); return Math.round(v / p) * p; }; // เลขนัยสำคัญ 3 ตัว

// kind: nebula (มีเมฆใน nebula.js), cluster/pulsar/stellar-bh/oddstar/farplanet (มีแบบจำลองใน models.js)
const item = (kind, type, note) => (id, name, aliases, ra, dec, dist, facts, sources, more = {}) => ({
  id, name, aliases, kind, type, ra, dec, ...(typeof dist === "string" ? { kpc: null, distanceLy: Number(dist) } : { kpc: dist, distanceLy: round(dist * LY) }), facts, sources, note, minor: true, ...more,
});
const born = item("nebula", "Star-forming nebula", CLOUD), planetary = item("nebula", "Planetary nebula", CLOUD), remnant = item("nebula", "Supernova remnant", CLOUD);
const globular = item("cluster", "Globular cluster", BALL), open = item("cluster", "Open star cluster", BALL);
const dead = item("pulsar", "Neutron star", BIG), odd = item("oddstar", "Extreme star", BIG), hole = item("stellar-bh", "Dormant black hole", `${BIG} The faint ring is there to help you find it. A dormant black hole gives off almost no light.`);
const far = item("farplanet", "Exoplanet", `${BIG} The surface is an illustration: nobody has seen one up close.`);

export const GALAXY_MORE = [
  // ---- เนบิวลา ----
  born("lagoon-nebula", "Lagoon Nebula", ["M8", "Messier 8", "NGC 6523"], 270.904, -24.378, 1.336,
    ["A huge cloud of glowing hydrogen, just bright enough to see without a telescope from a dark place.", "Dark lanes of dust cross it. One of them looks like a lagoon, which gave the nebula its name."], [KUHN, messier(8, "Lagoon Nebula")]),
  born("trifid-nebula", "Trifid Nebula", ["M20", "Messier 20", "NGC 6514"], 270.675, -22.972, 1.264,
    ["Dark bands of dust split its red glow into lobes. Trifid means divided into three.", "The blue part does not glow by itself. Its dust reflects the light of a nearby star."], [KUHN, messier(20, "Trifid Nebula")]),
  born("omega-nebula", "Omega Nebula", ["M17", "Messier 17", "Swan Nebula", "Horseshoe Nebula", "NGC 6618"], 275.196, -16.172, 1.68,
    ["Also called the Swan Nebula, it is one of the brightest star factories in our part of the galaxy.", "A young cluster hides behind the gas and lights it from inside."], [KUHN, messier(17, "Omega Nebula")]),
  born("rosette-nebula", "Rosette Nebula", ["Caldwell 49", "NGC 2237", "NGC 2244"], 97.98, 4.94, 1.55,
    ["Winds from the young stars in the middle have blown a hole in the cloud, so it looks like a rose.", "The flower is about 130 light-years wide."], [KUHN, wiki("Rosette_Nebula", "size")]),
  born("north-america-nebula", "North America Nebula", ["NGC 7000", "Caldwell 20"], 314.696, 44.33, 0.795,
    ["Its bright shape looks like the continent of North America. A dark cloud of dust makes the Gulf of Mexico.", "In the sky it covers several times the width of the full Moon, but it is very faint."], [arxiv("2006.08622", "Kuhn et al. 2020, ApJ 899, 128 (North America and Pelican nebulae: 795 pc)"), wiki("North_America_Nebula", "size")]),
  item("nebula", "Dark nebula", CLOUD)("horsehead-nebula", "Horsehead Nebula", ["Barnard 33", "B33", "IC 434"], 85.246, -2.458, "1300",
    ["A thick cloud of cold dust stands in front of glowing gas. By chance it has the shape of a horse's head.", "The horse is about 3 light-years tall. New light from nearby stars will wear it away in about 5 million years."],
    [wiki("Horsehead_Nebula"), { label: "ESA/Webb: the Horsehead Nebula (2024)", url: "https://esawebb.org/news/weic2411/" }]),
  born("tarantula-nebula", "Tarantula Nebula", ["30 Doradus", "NGC 2070"], 84.675, -69.1, "161000",
    ["This is the largest and brightest star-forming region in our galaxy's neighbourhood. It lies in the Large Magellanic Cloud.", "If it were as close as the Orion Nebula, its light would cast shadows on Earth."], [wiki("Tarantula_Nebula"), arxiv("1903.08096", "Pietrzyński et al. 2019, Nature 567, 200 (distance of the Large Magellanic Cloud)")]),
  planetary("helix-nebula", "Helix Nebula", ["NGC 7293", "Caldwell 63", "Eye of God"], 337.411, -20.837, 0.2,
    ["One of the closest shells of gas thrown off by a dying Sun-like star.", "Thousands of knots line the inside of the ring, like comets with tails. Each head is about as wide as our Solar System."], [wiki("Helix_Nebula")]),
  planetary("dumbbell-nebula", "Dumbbell Nebula", ["M27", "Messier 27", "NGC 6853"], 299.902, 22.721, "1200",
    ["In 1764 it became the first planetary nebula ever discovered. It has nothing to do with planets.", "It is gas from a dying star, seen from the side."], [messier(27, "Dumbbell Nebula")]),
  planetary("cats-eye-nebula", "Cat's Eye Nebula", ["NGC 6543", "Caldwell 6", "Cats Eye"], 269.639, 66.633, 1.0,
    ["The star in the middle threw off its outer layers in pulses. That left at least eleven rings around the bright eye.", "In 1864 its light showed for the first time that such nebulae are made of glowing gas, not of stars."], [wiki("Cat's_Eye_Nebula")]),
  planetary("butterfly-nebula", "Butterfly Nebula", ["NGC 6302", "Bug Nebula", "Caldwell 69"], 258.434, -37.104, 1.17,
    ["Its wings are gas racing away at more than 950,000 kilometres an hour.", "The star at the centre is one of the hottest known in our galaxy, more than 200,000 °C at its surface."], [wiki("NGC_6302"), { label: "ESA/Hubble: Butterfly emerges from stellar demise (2009)", url: "https://esahubble.org/images/heic0910h/" }]),
  planetary("southern-ring-nebula", "Southern Ring Nebula", ["NGC 3132", "Eight-Burst Nebula", "Caldwell 74"], 151.757, -40.436, "2500",
    ["It was one of the first targets that the James Webb telescope showed to the world, in July 2022.", "Two stars are easy to see at its centre. The fainter one is the one that died."], [wiki("NGC_3132")]),
  remnant("veil-nebula", "Veil Nebula", ["Cygnus Loop", "NGC 6960", "NGC 6992", "NGC 6995"], 312.75, 30.67, 0.735,
    ["Thin threads of gas mark the edge of a blast wave from a star that exploded more than 10,000 years ago.", "The whole loop is about 120 light-years wide and still growing."], [wiki("Veil_Nebula", "distance, age, size")]),
  remnant("cassiopeia-a", "Cassiopeia A", ["Cas A", "3C 461"], 350.85, 58.815, 3.4,
    ["The light of this explosion reached Earth around 1680, yet hardly anyone seems to have noticed it.", "Its debris contains the elements that the star made, such as oxygen, silicon and iron."], [wiki("Cassiopeia_A")]),
  remnant("sn-1987a", "SN 1987A", ["Supernova 1987A"], 83.867, -69.27, "168000",
    ["On 23 February 1987 it became the closest supernova seen from Earth since 1604.", "Three rings of gas surround it. The star shed them thousands of years before it exploded.", "Particles called neutrinos arrived a few hours before the light did."], [wiki("SN_1987A")]),
  item("nebula", "Unstable giant star and its cloud", CLOUD)("eta-carinae", "Eta Carinae", ["η Carinae", "Homunculus Nebula", "Eta Car"], 161.265, -59.684, 2.3,
    ["In the 1840s it briefly became the second brightest star in the night sky, although it is thousands of light-years away.", "That outburst threw out two huge bubbles of gas and dust. The star survived and will explode one day."], [wiki("Eta_Carinae")]),

  // ---- กระจุกดาว ----
  globular("47-tucanae", "47 Tucanae", ["NGC 104", "47 Tuc", "Caldwell 106"], 6.022, -72.081, 4.521, ["The second brightest globular cluster in the sky, after Omega Centauri.", "Stars in its crowded middle sometimes collide and merge."], [BAUM, wiki("47_Tucanae", "description")]),
  globular("m13", "Hercules Cluster", ["M13", "Messier 13", "NGC 6205", "Great Globular Cluster in Hercules"], 250.423, 36.461, 7.419, ["In 1974 the Arecibo radio telescope sent a message towards this cluster. It will take about 25,000 years to arrive."], [BAUM, messier(13, "Hercules Cluster")]),
  globular("m4", "Messier 4", ["M4", "NGC 6121"], 245.897, -26.526, 1.851, ["The closest large globular cluster to Earth, right next to the bright star Antares in our sky.", "One of its members is a planet about 13 billion years old, among the oldest known."], [BAUM, messier(4, "globular cluster")]),
  globular("m22", "Messier 22", ["M22", "NGC 6656", "Sagittarius Cluster"], 279.1, -23.905, 3.303, ["One of the first globular clusters ever found, in 1665."], [BAUM, messier(22, "globular cluster")]),
  globular("m15", "Messier 15", ["M15", "NGC 7078"], 322.493, 12.167, 10.709, ["Its stars are packed more tightly towards the middle than in almost any other cluster. The core has collapsed under its own gravity."], [BAUM, messier(15, "globular cluster")]),
  globular("m3", "Messier 3", ["M3", "NGC 5272"], 205.548, 28.377, 10.175, ["It holds about half a million stars, and more pulsating stars than any other cluster in the Milky Way."], [BAUM, messier(3, "globular cluster")]),
  globular("m5", "Messier 5", ["M5", "NGC 5904"], 229.638, 2.081, 7.479, ["Its stars are about 13 billion years old, almost as old as the universe."], [BAUM, messier(5, "globular cluster")]),
  globular("m54", "Messier 54", ["M54", "NGC 6715"], 283.764, -30.48, 26.283, ["It came from outside. This cluster sits at the heart of a small galaxy that the Milky Way is pulling apart."], [BAUM, messier(54, "globular cluster")]),
  open("hyades", "Hyades", ["Melotte 25", "Caldwell 41"], 66.75, 15.867, "153", ["The nearest star cluster to the Sun. It makes the V-shaped face of the Bull.", "Its stars were born together about 625 million years ago."], [wiki("Hyades_(star_cluster)")]),
  open("beehive-cluster", "Beehive Cluster", ["M44", "Messier 44", "Praesepe", "NGC 2632"], 130.1, 19.667, "610", ["To the naked eye it is a small misty patch. In 1609 Galileo saw that it is made of stars."], [wiki("Beehive_Cluster"), messier(44, "Beehive Cluster")]),
  open("double-cluster", "Double Cluster", ["NGC 869", "NGC 884", "h and Chi Persei", "Caldwell 14"], 35.17, 57.126, "7500", ["Two young clusters lie side by side, a few hundred light-years apart.", "They are only about 14 million years old. When they formed, the dinosaurs were already long gone."], [wiki("Double_Cluster")]),
  open("westerlund-1", "Westerlund 1", ["Wd1", "Ara Cluster"], 251.767, -45.851, "12000", ["The closest super star cluster to Earth. It holds tens of thousands of Suns' worth of stars in a space about 6 light-years wide.", "Some of its giant stars would swallow the orbit of Jupiter if they took the Sun's place."], [wiki("Westerlund_1"), { label: "ESA/Webb: a super star cluster, Westerlund 1 (2024)", url: "https://esawebb.org/images/potm2409a/" }]),

  // ---- ดาวนิวตรอน ----
  dead("vela-pulsar", "Vela Pulsar", ["PSR J0835-4510", "PSR B0833-45", "neutron star"], 128.836, -45.176, 0.287, ["The crushed core of a star that exploded about 11,000 years ago. It spins 11 times every second.", "It is about 20 kilometres wide, but heavier than the Sun."], [wiki("Vela_Pulsar", "position, distance, spin, age")]),
  dead("first-pulsar", "PSR B1919+21", ["LGM-1", "CP 1919", "Little Green Men", "first pulsar", "neutron star"], 290.437, 21.884, 0.3, ["The first pulsar ever found, by Jocelyn Bell in 1967. It flashes every 1.34 seconds.", "The signal was so regular that it was jokingly named LGM-1, for Little Green Men."], [wiki("PSR_B1919+21", "history and period"), { label: "ATNF Pulsar Catalogue (distance estimate)", url: "https://www.atnf.csiro.au/research/pulsar/psrcat/" }]),
  dead("sgr-1806-20", "SGR 1806−20", ["SGR 1806-20", "magnetar", "neutron star"], 272.164, -20.411, 8.7, ["A magnetar: a neutron star with the strongest kind of magnetic field known.", "On 27 December 2004 it gave off, in a tenth of a second, more energy than the Sun does in 100,000 years. The flash disturbed Earth's upper atmosphere."], [arxiv("0802.0815", "Bibby et al. 2008, MNRAS 386, L23 (distance to SGR 1806−20: 8.7 kpc)"), wiki("SGR_1806-20", "the 2004 flare")], { type: "Magnetar" }),
  dead("lich-pulsar", "PSR B1257+12", ["Lich", "Draugr", "Poltergeist", "Phobetor", "pulsar planets", "neutron star"], 195.015, 12.682, 0.71, ["In 1992 the first planets outside our Solar System were found here, going around a dead star.", "Three small worlds circle it, bathed in deadly radiation."], [wiki("PSR_B1257+12"), archive("PSR B1257+12")]),
  dead("j0740-6620", "PSR J0740+6620", ["heaviest neutron star", "neutron star"], 115.191, 66.343, 1.14, ["One of the heaviest neutron stars known, about 2.1 Suns in a ball some 25 kilometres wide.", "Much more mass and it would collapse into a black hole."], [arxiv("2104.00880", "Fonseca et al. 2021, ApJL 915, L12 (mass and distance of PSR J0740+6620)")]),

  // ---- หลุมดำเงียบและดาวสุดขั้ว ----
  hole("gaia-bh1", "Gaia BH1", ["dormant black hole"], 262.171, -0.581, 0.48, ["From 2022 to 2026 this was the closest black hole known. Then the Gaia telescope confirmed one about 650 light-years away.", "It weighs almost 10 Suns.", "A star much like our Sun circles it every 186 days. The wobble of that star gave it away."], [arxiv("2209.06833", "El-Badry et al. 2023, MNRAS 518, 1057 (Gaia BH1: 480 pc)"), { label: "Sci.News: Gaia Data Release 4 (the closest dormant black hole)", url: "https://www.sci.news/astronomy/gaias-data-release-4-15240.html" }]),
  hole("gaia-bh3", "Gaia BH3", ["dormant black hole"], 294.828, 14.931, 0.59, ["It weighs about 33 Suns, one of the heaviest black holes in the Milky Way made by a dying star.", "An old giant star circles it every 11.6 years."], [arxiv("2404.10486", "Gaia Collaboration 2024, A&A 686, L2 (Gaia BH3: 33 solar masses, 590 pc)"), DR4]),
  odd("vy-canis-majoris", "VY Canis Majoris", ["VY CMa"], 110.743, -25.768, 1.17, ["One of the largest stars known. In place of the Sun, it would reach past the orbit of Jupiter.", "It is dying fast, throwing off huge clumps of gas and dust."], [wiki("VY_Canis_Majoris")], { type: "Red hypergiant" }),
  odd("wr-140", "WR 140", ["Wolf-Rayet 140", "HD 193793"], 305.117, 43.854, 1.64, ["Two huge stars swing close to each other every eight years. Each time, their winds crash together and make a new shell of dust.", "The James Webb telescope saw at least 17 of these shells, like rings in a tree."], [{ label: "Lau et al. 2022, Nature Astronomy 6, 1308 (nested dust shells around WR 140)", url: "https://arxiv.org/abs/2210.06452" }, wiki("WR_140")], { type: "Pair of massive stars" }),

  // ---- ดาวเคราะห์ไกลกว่า 100 ปีแสง ----
  far("toi-700-d", "TOI-700 d", ["TOI-700", "TOI-700 e", "TOI-700 b", "TOI-700 c"], 97.096, -65.579, 0.031127, ["Two planets about the size of Earth, d and e, orbit here at the right distance for liquid water."], [archive("TOI-700")], { host: "TOI-700" }),
  far("k2-18-b", "K2-18 b", ["K2-18"], 172.56, 7.588, 0.03807, ["The James Webb telescope found methane and carbon dioxide in its air.", "In 2025 a team reported possible hints of a gas that living things make on Earth. Other teams looked at the same data and were not convinced."], [archive("K2-18"), wiki("K2-18b", "atmosphere")]),
  far("hr-8799", "HR 8799", ["HR 8799 b", "HR 8799 c", "HR 8799 d", "HR 8799 e"], 346.87, 21.134, 0.0409, ["Four giant planets, each heavier than Jupiter, photographed directly around their star.", "A film made from years of pictures shows them moving along their orbits."], [archive("HR 8799")], { type: "Planets seen directly" }),
  far("hd-209458-b", "HD 209458 b", ["Osiris", "HD 209458"], 330.792, 18.884, 0.0483, ["In 1999 it became the first planet seen passing in front of its star.", "The star's heat is blowing its atmosphere away into space."], [archive("HD 209458"), wiki("HD_209458_b", "atmosphere")]),
  far("kepler-16-b", "Kepler-16 b", ["Tatooine", "Kepler-16"], 289.075, 51.757, 0.075, ["A planet with two suns. Every sunset there is a double sunset.", "It is about as big as Saturn and too cold for liquid water."], [archive("Kepler-16")]),
  far("kepler-186-f", "Kepler-186 f", ["Kepler-186"], 298.653, 43.955, 0.1776, ["In 2014 this was the first planet close to Earth's size found where liquid water could last.", "Its small red star gives it only about a third of the light that Earth gets."], [archive("Kepler-186")]),
  far("wasp-12-b", "WASP-12 b", ["WASP-12"], 97.637, 29.672, 0.4325, ["It is so close to its star that gravity stretches it into the shape of an egg. A year there lasts 26 hours.", "It is spiralling inwards and will be destroyed in a few million years."], [archive("WASP-12"), wiki("WASP-12b", "shape and fate")]),
  far("kepler-452-b", "Kepler-452 b", ["Kepler-452", "Earth's cousin"], 296.004, 44.278, 0.5517, ["Its star is much like the Sun and its year lasts 385 days, almost like ours.", "It is about 60% wider than Earth. Nobody knows yet whether it is rocky."], [archive("Kepler-452")]),
];

// โครงสร้างใหญ่ของดาราจักร: ป้ายแขนวางบนแขนที่วาด (l/ระยะของป้าย ไม่ใช่ระยะถึงแขนจริง ซึ่งอยู่ใน span)
const ARMS = [
  { label: "NASA Science: The Milky Way Galaxy", url: "https://science.nasa.gov/resource/the-milky-way-galaxy/" },
  arxiv("1910.03357", "Reid et al. 2019, ApJ 885, 131 (spiral arms measured with radio parallaxes)"),
];
const ARM_N = "The arms are drawn as an illustration.";
export const STRUCTURE = [
  { id: "sagittarius-arm", name: "Sagittarius Arm", aliases: ["Carina–Sagittarius Arm", "Sagittarius-Carina Arm"], kind: "arm", type: "Spiral arm", l: 310.9, b: 0, distanceLy: 23300, kpc: null,
    span: "About 4,000 light-years to its nearest part", facts: ["The next arm inwards from the Sun. The Lagoon, Trifid, Omega and Eagle nebulae all shine in it or close to it."], note: ARM_N, sources: ARMS },
  { id: "scutum-centaurus-arm", name: "Scutum–Centaurus Arm", aliases: ["Scutum-Centaurus Arm", "Scutum-Crux Arm"], kind: "arm", type: "Spiral arm", l: 349.3, b: 0, distanceLy: 48200, kpc: null,
    span: "Between the Sagittarius Arm and the centre", facts: ["One of the two main arms of the Milky Way, rich in stars. It starts near the end of the central bar."], note: ARM_N, sources: ARMS },
  { id: "perseus-arm", name: "Perseus Arm", aliases: [], kind: "arm", type: "Spiral arm", l: 121.6, b: 0, distanceLy: 21900, kpc: null,
    span: "About 6,400 light-years to its nearest part", facts: ["The next arm outwards from the Sun, and one of the two main arms of the Milky Way.", "The Double Cluster and Cassiopeia A lie in it."], note: ARM_N, sources: ARMS },
  { id: "fermi-bubbles", name: "Fermi Bubbles", aliases: ["gamma-ray bubbles"], kind: "region", type: "Bubbles of hot gas and fast particles", l: 0, b: 0, distanceLy: 26700, kpc: null,
    span: "Around the centre of the galaxy, 26,700 light-years away", facts: ["Two giant bubbles rise about 25,000 light-years above and below the centre of the Milky Way. They shine in gamma rays, which our eyes cannot see.", "They were found in 2010. An outburst of the central black hole or a wave of exploding stars may have blown them."],
    note: "Shown only while selected. The colour stands for gamma rays.", sources: [arxiv("1005.5480", "Su, Slatyer & Finkbeiner 2010, ApJ 724, 1044 (giant gamma-ray bubbles)")] },
  { id: "dark-matter-halo", name: "Dark matter halo", aliases: ["dark matter", "Milky Way halo"], kind: "region", type: "Invisible matter around the galaxy", l: 0, b: 0, distanceLy: 26700, kpc: null,
    span: "All around us: the Sun lies inside it", facts: ["Stars far from the centre move too fast for the matter we can see to hold them. Something invisible adds the missing gravity.", "This dark matter makes up most of the mass of the Milky Way. Nobody knows yet what it is made of."],
    note: "Shown only while selected. Dark matter is invisible, so the glow is an illustration.", sources: [{ label: "NASA Science: Dark Matter", url: "https://science.nasa.gov/dark-matter/" }, wiki("Dark_matter_halo", "Milky Way halo")] },
];
