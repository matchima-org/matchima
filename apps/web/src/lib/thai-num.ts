/** Arabic → Thai digits for volume and paragraph numbers (๑๒๓). */
export const thaiNum = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[Number(d)]!);
