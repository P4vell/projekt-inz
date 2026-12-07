import { expandInterval, overlaps, type Interval } from "./intervals";

type BusySource = "booking" | "google" | "focus";

export type BusyBlock = Interval & {
  source: BusySource;
  id?: string;
  title?: string;
  bufferBefore?: number;
  bufferAfter?: number;
};

type Candidate = Interval & { bufferBefore?: number; bufferAfter?: number };

export type Conflict = { kind: "overlap" | "buffer"; block: BusyBlock };

export function findConflicts(candidate: Candidate, busy: readonly BusyBlock[]): Conflict[] {
  const padded = expandInterval(candidate, candidate.bufferBefore ?? 0, candidate.bufferAfter ?? 0);
  const conflicts: Conflict[] = [];
  for (const block of busy) {
    if (overlaps(candidate, block)) {
      conflicts.push({ kind: "overlap", block });
      continue;
    }
    const blockPadded =
      block.source === "booking"
        ? expandInterval(block, block.bufferBefore ?? 0, block.bufferAfter ?? 0)
        : block;
    if (overlaps(padded, block) || overlaps(candidate, blockPadded)) {
      conflicts.push({ kind: "buffer", block });
    }
  }
  return conflicts.sort((a, b) => a.block.start - b.block.start);
}

export function hasConflict(candidate: Candidate, busy: readonly BusyBlock[]): boolean {
  return findConflicts(candidate, busy).length > 0;
}
