// ปุ่ม "Read more" บนการ์ด: จุดหมาย → บทความในเว็บ (ล้วน; ตรวจใน tests/map/read.test.js ว่าหน้ามีจริง)
const BY_ID = {
  "sgr-a-star": "falling-into-a-black-hole", "cygnus-x-1": "black-holes", "gaia-bh1": "black-holes", "gaia-bh3": "black-holes", m87: "black-holes",
  "dark-matter-halo": "dark-matter", laniakea: "laniakea", "great-attractor": "laniakea", "local-void": "end-of-the-universe",
  sun: "the-life-of-a-star", betelgeuse: "the-life-of-a-star", "vy-canis-majoris": "the-life-of-a-star", "helix-nebula": "the-life-of-a-star", "ring-nebula": "the-life-of-a-star", "crab-nebula": "neutron-stars", "sn-1987a": "neutron-stars", "cassiopeia-a": "neutron-stars",
  "trappist-1": "strange-exoplanets", "51-pegasi": "strange-exoplanets", "hd-189733": "strange-exoplanets",
};
const BY_KIND = { pulsar: "neutron-stars", farplanet: "strange-exoplanets", exoplanet: "strange-exoplanets" };
const NEWS = { saturn: "saturn-decagon", moon: "artemis-2-moon", "lhs-1140-b": "lhs-1140-b-helium", "carina-nebula": "roman-first-images" };

export function readLink(dest) {
  if (dest.articleSlug) return `/explore/${dest.articleSlug}/`;
  if (NEWS[dest.id]) return `/news/${NEWS[dest.id]}/`;
  const s = BY_ID[dest.id] ?? BY_KIND[dest.kind];
  return s ? `/explore/${s}/` : null;
}
