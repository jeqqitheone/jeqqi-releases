export interface StalenessParams {
  wBreaks?: number; // default 0.6
  wTime?: number; // default 0.4
  tauBreaks?: number; // default 2.0
  tauTime?: number; // default 90.0
}

export function computeStaleness(
  breakCount: number,
  sessionMinutes: number,
  params?: StalenessParams,
): number {
  const w_b = params?.wBreaks ?? 0.6;
  const w_t = params?.wTime ?? 0.4;
  const tau_b = params?.tauBreaks ?? 2.0;
  const tau_t = params?.tauTime ?? 90.0;

  const breakFactor = 1 - Math.exp(-breakCount / tau_b);
  const timeFactor = 1 - Math.exp(-sessionMinutes / tau_t);

  return w_b * breakFactor + w_t * timeFactor;
}


