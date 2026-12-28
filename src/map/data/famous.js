// ดาวเด่นนอกกลุ่ม 25 ดวงที่ข้อมูลรายวันให้มา (ชั้น Nearby stars, ภายใน 100 ปีแสง) — เพิ่มเมื่อ 2026-12-28
// ดาวเคราะห์: ค่าจาก NASA Exoplanet Archive ผ่านแคตตาล็อก exoplanets.json ของ Stellarium (รัศมีแปลงจากดาวพฤหัส × 11.209)
//   https://github.com/Stellarium/stellarium/blob/master/plugins/Exoplanets/resources/exoplanets.json
// ดาวสว่าง/ดาวแคระ: ตำแหน่ง ระยะ และค่าดาวจากหน้าใน sources (SIMBAD)
const archive = (host) => ({ label: `NASA Exoplanet Archive: ${host}`, url: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(host)}` });
const wiki = (page, what = "position, distance, size") => ({ label: `Wikipedia: ${page.replace(/_/g, " ")} (${what})`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page)}` });
const PC = 3.26156, J = 11.209;
const RV = "Radial Velocity", TR = "Transit", IM = "Imaging";

// [archiveHost, id, name, aliases, RA°, Dec°, ระยะ pc, K, R☉, M☉, spectral, facts, [[ตัวอักษร, คาบ (วัน), a (AU), รัศมี (R พฤหัส), ปี, วิธี]]]
const HOSTS = [
  ["GJ 876", "gliese-876", "Gliese 876", ["GJ 876", "Ross 780", "HIP 113020"], 343.3196, -14.2637, 4.67, 3350, 0.36, 0.334, "M4 V",
    ["Three of its planets keep step: while the outer one goes round once, the next goes round twice and the third four times."],
    [["d", 1.938, 0.021, null, 2005, RV], ["c", 30.126, 0.134, null, 2000, RV], ["b", 61.0347, 0.214, null, 1998, RV], ["e", 124.4, 0.345, null, 2010, RV]]],
  ["GJ 581", "gliese-581", "Gliese 581", ["GJ 581", "HO Librae", "HIP 74995"], 229.8617, -7.7222, 6.3, 3498, 0.3, 0.31, "M2.5 V",
    ["In 2007 it was thought to hold the first planet where liquid water could last. Two of its claimed planets later turned out to be signals from the star itself."],
    [["e", 3.153, 0.029, null, 2009, RV], ["b", 5.368, 0.041, null, 2005, RV], ["c", 12.919, 0.074, null, 2007, RV]]],
  ["HD 219134", "hd-219134", "HD 219134", ["Gliese 892", "HR 8832", "HIP 114622"], 348.3207, 57.1684, 6.53, 4699, 0.778, 0.794, "K3 V",
    ["Its inner planet is the nearest rocky planet known to pass in front of its star as seen from Earth."],
    [["b", 3.0933, 0.037, 0.134, 2015, TR], ["c", 6.7652, 0.062, 0.1262, 2015, RV], ["f", 22.805, 0.139, null, 2015, RV], ["d", 46.71, 0.225, null, 2015, RV], ["h", 2198, 3.064, null, 2015, RV]]],
  ["GJ 667 C", "gliese-667-c", "Gliese 667 C", ["GJ 667 C", "142 G. Scorpii C"], 259.7451, -34.9978, 7.24, 3600, 0.31, 0.33, "M1.5 V",
    ["This small red star is the third member of its family. From its planets you would see two more suns in the sky."],
    [["b", 7.2004, 0.0505, null, 2009, RV], ["c", 28.14, 0.125, null, 2011, RV]]],
  ["AU Mic", "au-microscopii", "AU Microscopii", ["AU Mic", "HIP 102409"], 311.2897, -31.3409, 9.72, 3700, 0.75, 0.5, "M1 V",
    ["AU Microscopii is only about 20 million years old. Its planets still move inside the disc of dust they grew from."],
    [["b", 8.4634, 0.07, 0.4273, 2020, TR], ["c", 18.859, 0.119, 0.2248, 2020, TR]]],
  ["TRAPPIST-1", "trappist-1", "TRAPPIST-1", ["2MUCD 12171"], 346.6223, -5.0414, 12.47, 2560, 0.117, 0.08, "M8 V",
    ["Seven rocky planets, all close to the size of Earth, circle this tiny red star.", "All seven would fit well inside the orbit of Mercury. Three or more of them may be at the right distance for liquid water."],
    [["b", 1.510826, 0.01154, 0.09956, 2016, TR], ["c", 2.421937, 0.0158, 0.09787, 2016, TR], ["d", 4.049219, 0.02227, 0.0703, 2016, TR], ["e", 6.101013, 0.02925, 0.08208, 2017, TR], ["f", 9.20754, 0.03849, 0.09323, 2017, TR], ["g", 12.352446, 0.04683, 0.10072, 2017, TR], ["h", 18.772866, 0.06189, 0.06736, 2017, TR]]],
  ["55 Cnc", "55-cancri", "55 Cancri", ["55 Cnc", "Copernicus", "Rho1 Cancri", "HIP 43587"], 133.1492, 28.3308, 12.59, 5250, 0.963, 0.9, "K0 V",
    ["Its innermost planet is so close that a year there lasts 18 hours, and its surface is probably molten."],
    [["e", 0.736546, 0.016, 0.16558, 2004, RV], ["b", 14.6516, 0.118, null, 1996, RV], ["c", 44.3936, 0.247, null, 2002, RV], ["f", 260.58, 0.802, null, 2007, RV], ["d", 4799, 5.6, null, 2002, RV]]],
  ["GJ 1214", "gj-1214", "GJ 1214", ["Orkaria", "Enaiposha"], 258.8292, 4.9639, 14.64, 3026, 0.216, 0.15, "M4.5 V",
    ["Its planet is wrapped in haze so thick that even the James Webb telescope could not see through it."],
    [["b", 1.580404, 0.01411, 0.24463, 2009, TR]]],
  ["LHS 1140", "lhs-1140", "LHS 1140", ["GJ 3053"], 11.2472, -15.2741, 14.96, 3131, 0.186, 0.146, "M4.5 V",
    ["Planet b sits at the right distance for liquid water and may be covered in ice or by an ocean."],
    [["c", 3.777931, 0.02675, 0.11437, 2018, TR], ["b", 24.736, 0.0936, 0.15407, 2017, TR]]],
  ["51 Peg", "51-pegasi", "51 Pegasi", ["51 Peg", "Helvetios", "Dimidium", "HIP 113357"], 344.3667, 20.7688, 15.46, 5758, 1.176, 1.03, "G2 IV–V",
    ["In 1995 this became the first Sun-like star found to have a planet. The discovery won the 2019 Nobel Prize in Physics."],
    [["b", 4.2307966, 0.052, 1.2, 1995, RV]]],
  ["bet Pic", "beta-pictoris", "Beta Pictoris", ["β Pictoris", "bet Pic", "HIP 27321"], 86.8212, -51.0665, 19.44, 8052, 1.8, 1.73, "A6 V",
    ["This young star still wears a huge disc of dust and comets, the first ever photographed around another star.", "Two of its giant planets were seen directly, as points of light."],
    [["c", 1227, 2.68, 1.2, 2019, RV], ["b", 7707, 9.93, 1.35, 2008, IM]]],
  ["HD 189733", "hd-189733", "HD 189733", ["V452 Vulpeculae", "HIP 98505"], 300.1821, 22.7109, 19.78, 4875, 0.805, 0.8, "K1.5 V",
    ["Its giant planet is deep blue, but not from water. Winds of thousands of kilometres an hour blow tiny bits of glass sideways through its sky."],
    [["b", 2.2186, 0.031, 1.138, 2005, TR]]],
];

export const FAMOUS_PLANETS = HOSTS.flatMap(([host, , , , ra, dec, pc, K, R, M, sp, , ps]) => ps.map(([L, P, a, r, y, m]) => ({
  name: `${host} ${L}`, hostStar: host, radiusEarth: r ? Math.round(r * J * 100) / 100 : null, distanceLy: Math.round(pc * PC * 100) / 100, ra, dec,
  orbitAu: a, periodDays: P, starTempK: K, starRadiusSun: R, starMassSun: M, spectralType: sp, discYear: y, discMethod: m,
})));

const star = (id, name, aliases, ra, dec, distanceLy, tempK, radiusSun, massSun, spectralType, facts, page, more = {}) => ({ id, name, aliases, ra, dec, distanceLy, tempK, radiusSun, massSun, spectralType, facts, sources: [wiki(page)], ...more });

export const FAMOUS_STARS = [
  ...HOSTS.map(([host, id, name, aliases, ra, dec, pc, K, R, M, sp, facts]) => ({
    id, name, aliases, archiveHost: host, ra, dec, distanceLy: Math.round(pc * PC * 100) / 100, tempK: K, radiusSun: R, massSun: M, spectralType: sp, facts, sources: [archive(host)],
  })),
  // ---- ดาวแคระน้ำตาลและดาวตาย ----
  star("luhman-16", "Luhman 16", ["WISE 1049-5319", "Luhman 16 A", "Luhman 16 B", "brown dwarf"], 162.3288, -53.3195, 6.5, 1350, 0.087, 0.0327, "L7.5",
    ["Two brown dwarfs circle each other here, the nearest pair known. They are too small to shine by burning hydrogen like a star.", "Clouds of hot sand and iron drift across their faces."], "Luhman_16",
    { companion: { name: "Luhman 16 B", tempK: 1280, radiusSun: 0.087, massSun: 0.0266, spectralType: "T0.5", sepAu: 3.5 } }),
  star("wise-0855-0714", "WISE 0855−0714", ["WISE 0855-0714", "WISE J085510.83-071442.5", "brown dwarf", "Y dwarf"], 133.7861, -7.2447, 7.43, 250, 0.1, 0.006, "Y4",
    ["It is the coldest brown dwarf known, about as cold as the North Pole.", "It weighs only a few times as much as Jupiter and drifts through space without a star."], "WISE_0855−0714"),
  star("wolf-359", "Wolf 359", ["CN Leonis", "GJ 406"], 164.1203, 7.0147, 7.86, 2749, 0.144, 0.11, "M6 V",
    ["Wolf 359 is one of the nearest stars, yet far too faint to see without a telescope."], "Wolf_359"),
  star("procyon", "Procyon", ["Procyon A", "Procyon B", "Alpha Canis Minoris", "HIP 37279"], 114.8255, 5.225, 11.46, 6530, 2.048, 1.499, "F5 IV–V",
    ["Procyon has a hidden partner, a white dwarf about the size of Earth. The two circle each other every 40.8 years."], "Procyon",
    { companion: { name: "Procyon B", tempK: 7740, radiusSun: 0.01234, massSun: 0.602, spectralType: "DQZ", sepAu: 15 } }),
  star("61-cygni", "61 Cygni", ["Bessel's Star", "61 Cygni A", "61 Cygni B", "HIP 104214", "HIP 104217"], 316.7248, 38.7494, 11.4, 4526, 0.665, 0.7, "K5 V",
    ["In 1838 Friedrich Bessel measured how far away it is. It was the first star after the Sun to have its distance known."], "61_Cygni",
    { companion: { name: "61 Cygni B", tempK: 4077, radiusSun: 0.595, massSun: 0.63, spectralType: "K7 V", sepAu: 84 } }),
  star("van-maanens-star", "Van Maanen's Star", ["van Maanen 2", "Gliese 35", "white dwarf"], 12.2914, 5.3886, 14.07, 6130, 0.01129, 0.68, "DZ8",
    ["This is the nearest white dwarf that lives alone: the bare, cooling core of a star that died billions of years ago.", "Its light carries traces of rocky worlds that fell onto it."], "Van_Maanen_2"),
  // ---- ดาวสว่างบนฟ้า ----
  star("altair", "Altair", ["Alpha Aquilae", "HIP 97649"], 297.6958, 8.8683, 16.73, 7550, 1.79, 1.79, "A7 V",
    ["Altair spins once in about nine hours, so fast that it bulges at its middle. Our Sun needs more than three weeks."], "Altair"),
  star("vega", "Vega", ["Alpha Lyrae", "HIP 91262"], 279.2347, 38.7837, 25.04, 9602, 2.36, 2.135, "A0 V",
    ["Vega was the first star after the Sun to be photographed, in 1850.", "Earth's axis slowly turns, and in about 12,000 years Vega will be the pole star."], "Vega"),
  star("fomalhaut", "Fomalhaut", ["Alpha Piscis Austrini", "HIP 113368"], 344.4127, -29.6222, 25.13, 8590, 1.84, 1.92, "A4 V",
    ["Three rings of dust circle Fomalhaut, one inside the other. The James Webb telescope found the inner two in 2023."], "Fomalhaut"),
  star("arcturus", "Arcturus", ["Alpha Boötis", "HIP 69673"], 213.9153, 19.1824, 36.7, 4286, 25.4, 1.08, "K1.5 III",
    ["Arcturus shows what the Sun will become. It weighs about the same but has swollen to 25 times the width."], "Arcturus"),
  star("aldebaran", "Aldebaran", ["Alpha Tauri", "HIP 21421"], 68.9802, 16.5093, 66.6, 3900, 45.1, 1.16, "K5 III",
    ["Aldebaran is the red eye of the Bull. It seems to sit among the Hyades cluster but is less than half as far away."], "Aldebaran"),
];

// เมฆออร์ต: เปลือกดาวหางรอบระบบสุริยะ (จุดชมในชั้นดาวใกล้)
export const OORT = {
  id: "oort-cloud", name: "Oort Cloud", aliases: ["comet cloud", "Hills cloud"], layer: "stars", kind: "region", type: "Shell of icy bodies around the Sun",
  span: "about 2,000 to 100,000 AU from the Sun", view: 1.75,
  facts: [
    "Far beyond the planets, a giant shell of icy bodies is thought to surround the Sun. Comets that take thousands of years to return come from there.",
    "Nobody has seen it directly. At its speed, Voyager 1 needs about 300 years to reach its inner edge and perhaps 30,000 years to leave it.",
  ],
  note: "The points are an illustration. The Oort Cloud has never been observed directly.",
  sources: [{ label: "NASA Science: Oort Cloud", url: "https://science.nasa.gov/solar-system/oort-cloud/" }, { label: "NASA Science: Oort Cloud Facts", url: "https://science.nasa.gov/solar-system/oort-cloud/facts/" }],
};
