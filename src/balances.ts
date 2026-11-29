export function interpolateBalance(from: number, to: number, progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  return Math.round(from + (to - from) * (1 - (1 - t) ** 3));
}
