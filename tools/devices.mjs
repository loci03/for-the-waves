/**
 * The screens the game is checked on, in points. The iPhone Duo appears in every pose
 * Apple names. Its bar sits on the right edge when it is closed, not at the top.
 */
const none = { t: 0, r: 0, b: 0, l: 0 };
const spine = (active) => ({ x: 475.5, y: 0, w: 0, h: 669, axis: 'v', active });
const hinge = (active) => ({ x: 0, y: 475.5, w: 669, h: 0, axis: 'h', active });
export const DEVICES = {
  pro15: { w: 393, h: 852, dpr: 3, safe: { t: 59, r: 0, b: 34, l: 0 } },
  pro15side: { w: 852, h: 393, dpr: 3, safe: { t: 0, r: 59, b: 21, l: 59 } },
  phone12: { w: 390, h: 844, dpr: 3, safe: { t: 47, r: 0, b: 34, l: 0 } },
  phone12side: { w: 844, h: 390, dpr: 3, safe: { t: 0, r: 47, b: 21, l: 47 } },
  mini12: { w: 375, h: 812, dpr: 3, safe: { t: 50, r: 0, b: 34, l: 0 } },
  safari15: { w: 393, h: 659, dpr: 3, safe: none },
  duoClosed: { w: 466, h: 678, dpr: 3, safe: { t: 0, r: 84, b: 21, l: 0 } },
  duoClosedSide: { w: 678, h: 466, dpr: 3, safe: { t: 0, r: 84, b: 21, l: 0 } },
  duoTent: { w: 678, h: 466, dpr: 3, safe: { t: 0, r: 0, b: 21, l: 84 } },
  duoWide: { w: 951, h: 669, dpr: 3, safe: { t: 24, r: 0, b: 21, l: 0 }, fold: spine(false) },
  duoTall: { w: 669, h: 951, dpr: 3, safe: { t: 24, r: 0, b: 21, l: 0 }, fold: hinge(false) },
  duoBook: { w: 951, h: 669, dpr: 3, safe: { t: 24, r: 0, b: 21, l: 0 }, fold: spine(true) },
  duoLaptop: { w: 669, h: 951, dpr: 3, safe: { t: 24, r: 0, b: 21, l: 0 }, fold: hinge(true) },
  duoSplit: { w: 385, h: 669, dpr: 3, safe: { t: 24, r: 0, b: 21, l: 0 } },
  duoSafari: { w: 382, h: 600, dpr: 3, safe: none },
  duoSafariSide: { w: 594, h: 380, dpr: 3, safe: none },
  ipad: { w: 1024, h: 1366, dpr: 2, safe: { t: 24, r: 0, b: 20, l: 0 } },
  ipadSide: { w: 1366, h: 1024, dpr: 2, safe: { t: 24, r: 0, b: 20, l: 0 } },
  desktop: { w: 1440, h: 860, dpr: 1, safe: none },
};
