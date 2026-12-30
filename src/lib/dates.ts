import { DAY } from './srs.ts'
/** Local calendar day, e.g. "2026-06-10" */
export function dayKey(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(t: number, n: number): number { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime() }
export const lastDays = (now: number, n: number): string[] => Array.from({ length: n }, (_, i) => dayKey(addDays(now, i - n + 1)))
export { DAY }
