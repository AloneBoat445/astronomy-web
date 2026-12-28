// ชั้น Milky Way — คณิต/ข้อมูลล้วน (ไม่ใช้ Three)
// หน่วย: ปีแสง, ดวงอาทิตย์ที่จุดกำเนิด, กรอบ ecliptic เดียวกับชั้นดาวใกล้
import { GALAXY } from "./data/galaxy.js";
import { GALAXY_MORE, STRUCTURE } from "./data/galaxy-more.js";
import { raDecToXyz } from "./stars.js";

const RAD = Math.PI / 180;
// IAU J2000: ขั้วเหนือดาราจักร (RA, Dec) และ l ของขั้วเหนือท้องฟ้า
const NGP_RA = 192.85948, NGP_DEC = 27.12825, L_NCP = 122.93192;

export const GALAXY_OV = "galaxy-overview";
export const CENTRE_LY = 26700; // ระยะถึงใจกลาง (GRAVITY 2019)

// l/b (องศา) + ระยะ → {x,y,z} ปีแสง: ดาราจักร → ศูนย์สูตร → ecliptic
export function galToXyz(lDeg, bDeg, distLy) {
  const b = bDeg * RAD, dl = (L_NCP - lDeg) * RAD, dg = NGP_DEC * RAD;
  const sinDec = Math.sin(dg) * Math.sin(b) + Math.cos(dg) * Math.cos(b) * Math.cos(dl);
  const y = Math.cos(b) * Math.sin(dl); // cosδ·sin(α − α_NGP)
  const x = Math.cos(dg) * Math.sin(b) - Math.sin(dg) * Math.cos(b) * Math.cos(dl); // cosδ·cos(α − α_NGP)
  const ra = NGP_RA + Math.atan2(y, x) / RAD;
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) / RAD;
  return raDecToXyz(ra, dec, distLy);
}

// ใจกลางดาราจักร = ตำแหน่ง Sgr A* ในฉาก
export const CENTRE = galToXyz(0, 0, CENTRE_LY);

// ข้อมูล → จุดหมายชั้น galaxy (pos เป็นปีแสง)
export const GALAXY_ALL = [...GALAXY, ...STRUCTURE, ...GALAXY_MORE];
export function galaxyDestinations(list = GALAXY_ALL) {
  return list.map((g) => {
    const d = {
      id: g.id, name: g.name, aliases: [...(g.aliases ?? [])], layer: "galaxy",
      kind: g.kind, type: g.type, pos: g.ra == null ? galToXyz(g.l, g.b, g.distanceLy) : raDecToXyz(g.ra, g.dec, g.distanceLy),
      distanceLy: g.distanceLy, kpc: g.kpc ?? null,
      facts: [...g.facts], sources: [...g.sources],
    };
    if (g.minor) d.minor = true; // ป้ายขึ้นเมื่อเข้าใกล้หรือถูกเลือก
    if (g.span) d.span = g.span; // แถวระยะเป็นข้อความ (แขนกังหัน โครงสร้างใหญ่)
    if (g.here) d.here = true; // ดวงอาทิตย์อยู่ในนี้ (แขนโอไรออน)
    if (g.note) d.note = g.note; // หมายเหตุการ์ด (เช่น วงโคจรดาว S เป็นภาพประกอบ)
    return d;
  });
}

// วงบอกระยะจากดวงอาทิตย์ในระนาบดาราจักร (ปีแสง) + ที่วางป้ายของแต่ละวง
export const RINGS = [500, 1000, 2000, 5000];
export const ringId = (r) => `ring-${r}`;
export const ringPoint = (r, l) => galToXyz(l, 0, r);
export const RING_LABELS = RINGS.map((r) => ({ id: ringId(r), name: `${r.toLocaleString("en-US")} ly`, kind: "ring", layer: "galaxy", pos: ringPoint(r, 330) }));

// ดาวสว่าง/วงระยะจางตามระยะกล้องถึงดวงอาทิตย์: ใกล้ = เต็ม, เห็นทั้งดาราจักร = หายหมด
export const farFade = (d) => 1 - Math.min(1, Math.max(0, (d - 9000) / 17000));

// หมอก/ฝุ่นของแขน (ก้อนกว้างหลายพันปีแสง) จางเมื่อซูมใกล้: อยู่ในดิสก์แล้วไม่เป็นม่านขุ่นเต็มจอ
export const veil = (zoom) => 0.06 + 0.94 * Math.min(1, Math.max(0, (zoom - 1500) / 28500));

export { GALAXY };
