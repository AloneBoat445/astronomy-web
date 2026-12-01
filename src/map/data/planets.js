// ธาตุวงโคจรจาก JPL "Approximate Positions of the Planets" ตาราง 1 (1800–2050 AD)
// https://ssd.jpl.nasa.gov/planets/approx_pos.html
// รัศมีที่เส้นศูนย์สูตร (km) = เส้นผ่านศูนย์กลาง/2 จาก NASA Planetary Fact Sheet
// https://nssdc.gsfc.nasa.gov/planetary/factsheet/
// หน่วย: a เป็น AU, มุมเป็นองศา, d* คืออัตราต่อศตวรรษ (Earth = แถว "EM Bary")
export const PLANETS = [
  {
    id: "mercury", name: "Mercury", color: "#9a8f86", radiusKm: 2439.5,
    el: { a: 0.38709927, e: 0.20563593, I: 7.00497902, L: 252.2503235, wbar: 77.45779628, node: 48.33076593,
      da: 0.00000037, de: 0.00001906, dI: -0.00594749, dL: 149472.67411175, dwbar: 0.16047689, dnode: -0.12534081 },
  },
  {
    id: "venus", name: "Venus", color: "#d9b778", radiusKm: 6052,
    el: { a: 0.72333566, e: 0.00677672, I: 3.39467605, L: 181.9790995, wbar: 131.60246718, node: 76.67984255,
      da: 0.0000039, de: -0.00004107, dI: -0.0007889, dL: 58517.81538729, dwbar: 0.00268329, dnode: -0.27769418 },
  },
  {
    id: "earth", name: "Earth", color: "#5b8fc7", radiusKm: 6378,
    el: { a: 1.00000261, e: 0.01671123, I: -0.00001531, L: 100.46457166, wbar: 102.93768193, node: 0.0,
      da: 0.00000562, de: -0.00004392, dI: -0.01294668, dL: 35999.37244981, dwbar: 0.32327364, dnode: 0.0 },
  },
  {
    id: "mars", name: "Mars", color: "#c1654a", radiusKm: 3396,
    el: { a: 1.52371034, e: 0.0933941, I: 1.84969142, L: -4.55343205, wbar: -23.94362959, node: 49.55953891,
      da: 0.00001847, de: 0.00007882, dI: -0.00813131, dL: 19140.30268499, dwbar: 0.44441088, dnode: -0.29257343 },
  },
  {
    id: "jupiter", name: "Jupiter", color: "#c9a47e", radiusKm: 71492,
    el: { a: 5.202887, e: 0.04838624, I: 1.30439695, L: 34.39644051, wbar: 14.72847983, node: 100.47390909,
      da: -0.00011607, de: -0.00013253, dI: -0.00183714, dL: 3034.74612775, dwbar: 0.21252668, dnode: 0.20469106 },
  },
  {
    id: "saturn", name: "Saturn", color: "#d8c38f", radiusKm: 60268,
    el: { a: 9.53667594, e: 0.05386179, I: 2.48599187, L: 49.95424423, wbar: 92.59887831, node: 113.66242448,
      da: -0.0012506, de: -0.00050991, dI: 0.00193609, dL: 1222.49362201, dwbar: -0.41897216, dnode: -0.28867794 },
  },
  {
    id: "uranus", name: "Uranus", color: "#8fc9cf", radiusKm: 25559,
    el: { a: 19.18916464, e: 0.04725744, I: 0.77263783, L: 313.23810451, wbar: 170.9542763, node: 74.01692503,
      da: -0.00196176, de: -0.00004397, dI: -0.00242939, dL: 428.48202785, dwbar: 0.40805281, dnode: 0.04240589 },
  },
  {
    id: "neptune", name: "Neptune", color: "#4f6fb8", radiusKm: 24764,
    el: { a: 30.06992276, e: 0.00859048, I: 1.77004347, L: -55.12002969, wbar: 44.96476227, node: 131.78422574,
      da: 0.00026291, de: 0.00005105, dI: 0.00035372, dL: 218.45945325, dwbar: -0.32241464, dnode: -0.00508664 },
  },
];
