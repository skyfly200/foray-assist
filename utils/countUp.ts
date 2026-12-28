/**
 * The number to show `elapsed` ms into a count-up from `from` to `to` (ease-out cubic).
 * `elapsed` is clamped: a frame's timestamp can be earlier than the time the animation was
 * asked for, and an unclamped negative value runs the curve backwards past `from`.
 */
export function countUpValue(from: number, to: number, elapsed: number, duration: number): number {
  const p = Math.min(1, Math.max(0, elapsed / duration))
  return Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)))
}
