// Periodic table layout for the element codex: [row, column] for atomic
// numbers 1–118, 18 columns. Lanthanides and actinides sit in rows 9 and 10
// (row 8 is the gap), columns 3–17, as on a printed table.
export function periodicCell(z) {
  if (z === 1) return [1, 1];
  if (z === 2) return [1, 18];
  // Periods 2 and 3: two s-block columns, then six p-block at 13–18.
  for (const [start, row] of [[3, 2], [11, 3]]) {
    if (z >= start && z < start + 8) {
      const i = z - start;
      return [row, i < 2 ? i + 1 : i + 11];
    }
  }
  if (z >= 19 && z <= 36) return [4, z - 18];
  if (z >= 37 && z <= 54) return [5, z - 36];
  for (const [start, row, fRow] of [[55, 6, 9], [87, 7, 10]]) {
    if (z >= start && z < start + 32) {
      const i = z - start;
      if (i < 2) return [row, i + 1];
      if (i < 17) return [fRow, i + 1];   // La–Lu, Ac–Lr: columns 3–17
      return [row, i - 13];               // Hf–Rn, Rf–Og: columns 4–18
    }
  }
  return null;
}
