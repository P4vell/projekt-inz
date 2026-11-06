import { type Slot } from "./slots";

export function nearestSlots(slots: readonly Slot[], target: Date, count = 3): Slot[] {
  const targetMs = target.getTime();
  return [...slots]
    .filter((slot) => slot.start.getTime() !== targetMs)
    .sort((a, b) => {
      const distance =
        Math.abs(a.start.getTime() - targetMs) - Math.abs(b.start.getTime() - targetMs);
      return distance !== 0 ? distance : a.start.getTime() - b.start.getTime();
    })
    .slice(0, count)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}
