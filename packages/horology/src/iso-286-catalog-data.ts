/** Pure declarative ISO 286-1:2010 Tables 1 & 2 (swapped by Vite knowledge-pack plugin). */
export const IT_TABLE_UM_DATA: Readonly<Record<5 | 6 | 7 | 8 | 9 | 10 | 11, readonly number[]>> =
  Object.freeze({
    5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27],
    6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40],
    7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63],
    8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97],
    9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155],
    10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250],
    11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400],
  });

export const SHAFT_DEV_MAIN_UM_DATA: Readonly<{
  readonly f: readonly number[];
  readonly g: readonly number[];
  readonly h: readonly number[];
  readonly k4to7: readonly number[];
  readonly m: readonly number[];
  readonly n: readonly number[];
  readonly p: readonly number[];
}> = Object.freeze({
  f: [-6, -10, -13, -16, -20, -25, -30, -36, -43, -50, -56, -62, -68],
  g: [-2, -4, -5, -6, -7, -9, -10, -12, -14, -15, -17, -18, -20],
  h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  k4to7: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5],
  m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23],
  n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40],
  p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68],
});

export const SHAFT_S_SUBSTEPS_UM_DATA: readonly (readonly [maxMm: number, eiUm: number])[] =
  Object.freeze([
    [3, 14],
    [6, 19],
    [10, 23],
    [18, 28],
    [30, 35],
    [50, 43],
    [65, 53],
    [80, 59],
    [100, 71],
    [120, 79],
    [140, 92],
    [160, 100],
    [180, 108],
    [200, 122],
    [225, 130],
    [250, 140],
    [280, 158],
    [315, 170],
    [355, 190],
    [400, 208],
    [450, 232],
    [500, 252],
  ] as const);
