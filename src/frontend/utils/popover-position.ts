export interface PopoverRect { x: number; y: number; width: number; height: number }

export function popoverPosition(anchor: PopoverRect, size: Pick<PopoverRect, "width" | "height">, bounds: PopoverRect) {
  const gap = 6;
  const candidates = [
    { x: anchor.x, y: anchor.y - size.height - gap },
    { x: anchor.x + anchor.width + gap, y: anchor.y },
    { x: anchor.x - size.width - gap, y: anchor.y },
    { x: anchor.x, y: anchor.y + anchor.height + gap },
  ];
  const overflow = (p: { x: number; y: number }) => Math.max(0, bounds.x - p.x) + Math.max(0, bounds.y - p.y) + Math.max(0, p.x + size.width - bounds.x - bounds.width) + Math.max(0, p.y + size.height - bounds.y - bounds.height);
  const best = candidates.sort((a, b) => overflow(a) - overflow(b))[0];
  return {
    left: Math.max(bounds.x, Math.min(best.x, bounds.x + bounds.width - size.width)),
    top: Math.max(bounds.y, Math.min(best.y, bounds.y + bounds.height - size.height)),
  };
}
