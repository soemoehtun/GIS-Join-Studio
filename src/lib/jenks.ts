// ============================================================
// Jenks Natural Breaks, Quantile, and Equal Interval
// ============================================================

/**
 * Classical Fisher-Jenks Natural Breaks classification.
 * Returns sorted array of class boundaries: [min, break1, break2, ..., max]
 */
export function jenksBreaks(data: number[], nClasses: number): number[] {
  if (!data || data.length === 0) return [];
  const sorted = [...data].sort((a, b) => a - b);
  const numData = sorted.length;
  const k = Math.min(nClasses, numData);

  if (k <= 1 || numData <= k) {
    return Array.from(new Set(sorted)).sort((a, b) => a - b);
  }

  // mat1: lower class limits
  const mat1: number[][] = Array.from({ length: numData + 1 }, () =>
    new Array(k + 1).fill(0)
  );
  // mat2: variance combinations
  const mat2: number[][] = Array.from({ length: numData + 1 }, () =>
    new Array(k + 1).fill(Infinity)
  );

  for (let y = 1; y <= k; y++) {
    mat1[0][y] = 1;
    mat2[0][y] = 0;
    for (let t = 1; t <= numData; t++) {
      mat2[t][y] = Infinity;
    }
  }

  for (let l = 2; l <= numData; l++) {
    let s1 = 0;
    let s2 = 0;
    let w = 0;
    let v = 0;
    for (let m = 1; m <= l; m++) {
      const i3 = l - m + 1;
      const val = sorted[i3 - 1];
      s2 += val * val;
      s1 += val;
      w++;
      v = s2 - (s1 * s1) / w;
      const i4 = i3 - 1;
      if (i4 !== 0) {
        for (let p = 2; p <= k; p++) {
          if (mat2[l][p] >= v + mat2[i4][p - 1]) {
            mat1[l][p] = i3;
            mat2[l][p] = v + mat2[i4][p - 1];
          }
        }
      }
    }
    mat1[l][1] = 1;
    mat2[l][1] = v;
  }

  let curr = numData;
  const kclass: number[] = new Array(k + 1).fill(0);
  kclass[k] = sorted[numData - 1];
  kclass[0] = sorted[0];

  let count = k;
  while (count >= 2) {
    const id = (mat1[curr]?.[count] ?? 1) - 2;
    kclass[count - 1] = sorted[Math.max(0, Math.min(sorted.length - 1, id))];
    curr = (mat1[curr]?.[count] ?? 1) - 1;
    count--;
  }

  const roundFloat = (v: number) => (Number.isInteger(v) ? v : Number(v.toFixed(2)));
  return Array.from(new Set(kclass.map(roundFloat))).sort((a, b) => a - b);
}

/**
 * Quantile classification: distributes equal number of records into each class.
 * Returns sorted array of class boundaries: [min, break1, break2, ..., max]
 */
export function classifyQuantile(values: number[], nClasses: number): number[] {
  if (!values || values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const k = Math.min(nClasses, sorted.length);
  const bounds = [min];
  for (let i = 1; i < k; i++) {
    const idx = Math.floor((i / k) * sorted.length);
    bounds.push(sorted[idx]);
  }
  bounds.push(max);
  const roundFloat = (v: number) => (Number.isInteger(v) ? v : Number(v.toFixed(2)));
  return Array.from(new Set(bounds.map(roundFloat))).sort((a, b) => a - b);
}

/**
 * Equal Interval classification: divides the value range into equal size steps.
 * Returns sorted array of class boundaries: [min, break1, break2, ..., max]
 */
export function classifyEqual(values: number[], nClasses: number): number[] {
  if (!values || values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max || nClasses <= 1) return [min, max];
  const step = (max - min) / nClasses;
  const bounds = [min];
  for (let i = 1; i < nClasses; i++) {
    bounds.push(min + i * step);
  }
  bounds.push(max);
  const roundFloat = (v: number) => (Number.isInteger(v) ? v : Number(v.toFixed(2)));
  return Array.from(new Set(bounds.map(roundFloat))).sort((a, b) => a - b);
}
