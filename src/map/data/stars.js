// ดาวที่รวมมากับเว็บ (ชั้น Nearby stars) — ค่าจริงทุกตัว ที่มาอยู่ใน sources (ตรวจเมื่อ 2026-12-03)
// archiveHost = ชื่อโฮสต์ใน NASA Exoplanet Archive ตรงตัว ใช้รวมกับดาวเคราะห์รายวัน
// ra/dec เป็นองศา (ICRS J2000), distanceLy = ปีแสง, radiusSun/massSun = เท่าดวงอาทิตย์

const archive = (host) => ({
  label: `NASA Exoplanet Archive: ${host}`,
  url: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(host)}`,
});

const SUN_FS = { label: "NASA Sun Fact Sheet", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html" };
const AKESON = { label: "Akeson et al. 2021, AJ 162, 14 (α Cen AB orbit, masses, parallax)", url: "https://arxiv.org/abs/2104.10086" };
const KERV17 = { label: "Kervella et al. 2017, A&A 597, A137, Table 5 (α Cen A/B radius, temperature)", url: "https://www.aanda.org/articles/aa/full_html/2017/01/aa29505-16/T5.html" };
const KERV16 = { label: "Kervella et al. 2016, A&A 594, A107 (α Cen AB period, spectral types)", url: "https://arxiv.org/abs/1610.06079" };
const BOND = { label: "Bond et al. 2017, ApJ 840, 70 (Sirius orbit, masses, temperatures, radii)", url: "https://arxiv.org/abs/1703.10625" };
const JOYCE = { label: "Joyce et al. 2020, ApJ 902, 63 (Betelgeuse distance, radius)", url: "https://arxiv.org/abs/2006.09837" };
const LEVESQUE = { label: "Levesque & Massey 2020, ApJL 891, L37 (Betelgeuse temperature)", url: "https://arxiv.org/abs/2002.10463" };
const wiki = (page, what) => ({ label: `Wikipedia: ${page.replace(/_/g, " ")} (${what}, from SIMBAD)`, url: `https://en.wikipedia.org/wiki/${page}` });

export const STARS = [
  {
    // จุดยึดที่จุดกำเนิด: ประตูกลับเข้าระบบสุริยะ (ไม่ใช่ "sun" ของชั้นสุริยะ)
    id: "solar-system", name: "Solar System", aliases: ["our solar system", "home system"], anchor: true,
    ra: 0, dec: 0, distanceLy: 0, tempK: 5772, radiusSun: 1, massSun: 1, spectralType: "G2 V",
    facts: ["Home: the Sun and everything that orbits it.", "Pick it to fly back into the Solar System map."],
    sources: [SUN_FS],
  },
  {
    id: "alpha-centauri", name: "Alpha Centauri",
    aliases: ["Alpha Centauri A", "Alpha Centauri B", "alf Cen", "Alpha Cen", "Rigil Kentaurus", "Toliman", "HD 128620", "HD 128621"],
    // ตำแหน่งของ A; ระยะจาก parallax 750.81 mas (Akeson) = 1.3319 pc
    ra: 219.90206, dec: -60.83399, distanceLy: 4.34,
    tempK: 5795, radiusSun: 1.2234, massSun: 1.0788, spectralType: "G2 V",
    // sepAu = กึ่งแกนเอก 17.4930″ / 0.75081″ (Akeson) = 23.3 AU
    companion: { name: "Alpha Centauri B", tempK: 5231, radiusSun: 0.8632, massSun: 0.9092, spectralType: "K1 V", sepAu: 23.3 },
    facts: [
      "Alpha Centauri A is the closest Sun-like star to the Sun.",
      "Its two stars circle each other once every 79.9 years.",
    ],
    sources: [AKESON, KERV17, KERV16, wiki("Alpha_Centauri", "coordinates")],
  },
  {
    id: "proxima-centauri", name: "Proxima Centauri", aliases: ["Proxima", "Proxima Cen", "HIP 70890"],
    archiveHost: "Proxima Cen",
    // ค่าเดียวกับ archive (pscomppars; ระยะจาก parallax 768.5 mas)
    ra: 217.3934657, dec: -62.6761821, distanceLy: 4.24,
    tempK: 2900, radiusSun: 0.141, massSun: 0.1221, spectralType: "M5.5 V",
    facts: ["Proxima Centauri is our closest stellar neighbor, just over four light-years from Earth."],
    sources: [
      archive("Proxima Cen"),
      { label: "NASA Science: Hubble's New Shot of Proxima Centauri", url: "https://science.nasa.gov/missions/hubble/hubbles-new-shot-of-proxima-centauri-our-nearest-neighbor" },
    ],
  },
  {
    id: "barnards-star", name: "Barnard's Star", aliases: ["Barnard", "Barnard's star", "HIP 87937"],
    archiveHost: "Barnard's star",
    // ค่าเดียวกับ archive (pscomppars; ระยะจาก parallax 547.451 mas)
    ra: 269.4486144, dec: 4.7379808, distanceLy: 5.96,
    tempK: 3195, radiusSun: 0.185, massSun: 0.162, spectralType: "M3.5-4 V",
    facts: ["Barnard's Star is the closest single star to our Sun, about six light-years away."],
    sources: [
      archive("Barnard's star"),
      { label: "ESO: New planet discovered orbiting closest single star to our Sun (eso2414)", url: "https://www.eso.org/public/news/eso2414/" },
    ],
  },
  {
    id: "sirius", name: "Sirius", aliases: ["Sirius A", "Sirius B", "alf CMa", "Alpha Canis Majoris"],
    // ระยะจาก parallax 0.3789″ (Bond) = 2.639 pc
    ra: 101.28716, dec: -16.71612, distanceLy: 8.61,
    tempK: 9845, radiusSun: 1.7144, massSun: 2.063, spectralType: "A1 V",
    // sepAu = กึ่งแกนเอก 7.4957″ / 0.3789″ (Bond) = 19.78 AU
    companion: { name: "Sirius B", tempK: 25369, radiusSun: 0.008098, massSun: 1.018, spectralType: "DA2", sepAu: 19.78 },
    facts: [
      "Sirius B, a white dwarf, circles Sirius A once every 50.1 years.",
      "Sirius B packs 1.02 times the Sun's mass into a star smaller than 1% of the Sun's width.",
    ],
    sources: [BOND, wiki("Sirius", "coordinates")],
  },
  {
    id: "betelgeuse", name: "Betelgeuse", aliases: ["alf Ori", "Alpha Orionis", "HIP 27989"], edge: true,
    // ไกลเกินชั้น: วาดที่ขอบชั้นตามทิศจริง ระยะจริง 168 pc (Joyce) = 548 ly
    ra: 88.79294, dec: 7.40706, distanceLy: 548,
    tempK: 3600, radiusSun: 764, massSun: null, spectralType: "M1–M2 Ia–ab",
    facts: [
      "Betelgeuse is a red supergiant about 764 times the Sun's radius.",
      "In February 2020 it went through an unprecedented dimming.",
    ],
    sources: [JOYCE, LEVESQUE, wiki("Betelgeuse", "coordinates, spectral type")],
  },
];

// ชื่อสามัญของโฮสต์ใน archive ที่ไม่มีดาวรวมมา (ยืนยันตัวตนจากรายชื่อดาวใกล้ + HD/HIP จาก archive)
const NEAR = { label: "Wikipedia: List of nearest stars (common names)", url: "https://en.wikipedia.org/wiki/List_of_nearest_stars" };

export const NAMES = {
  "GJ 411": { name: "Lalande 21185", aliases: ["Gliese 411", "HD 95735", "HIP 54035"], sources: [NEAR] },
  "eps Eri": { name: "Epsilon Eridani", aliases: ["Ran", "HD 22049", "HIP 16537"], sources: [NEAR] },
  "GJ 887": { name: "Lacaille 9352", aliases: ["Gliese 887", "HD 217987", "HIP 114046"], sources: [NEAR] },
  "Ross 128": { name: "Ross 128", aliases: ["FI Virginis", "HIP 57548"], sources: [NEAR] },
  "Gl 725 A": { name: "Struve 2398 A", aliases: ["GJ 725 A", "Gliese 725 A", "HD 173739", "HIP 91768"], sources: [NEAR] },
  "Gl 725 B": { name: "Struve 2398 B", aliases: ["GJ 725 B", "Gliese 725 B", "HD 173740", "HIP 91772"], sources: [NEAR] },
  "GJ 15 A": { name: "Groombridge 34 A", aliases: ["Gliese 15 A", "GX Andromedae", "HD 1326", "HIP 1475"], sources: [NEAR] },
  "tau Cet": { name: "Tau Ceti", aliases: ["HD 10700", "HIP 8102"], sources: [NEAR] },
  "eps Ind A": { name: "Epsilon Indi A", aliases: ["HD 209100", "HIP 108870"], sources: [NEAR] },
  "GJ 1061": { name: "GJ 1061", aliases: ["LHS 1565"], sources: [NEAR] },
};
