// Shield grid: every panel has a charge from 0 to 100 and can be offline.
interface Panel {
  id: string;
  charge: number;
  online: boolean;
}

type ChargeStatus = 'critical' | 'low' | 'stable';

/** Average charge of the online panels, rounded down; 0 when no panel is online. */
function averageCharge(panels: readonly Panel[]): number {
  const online = panels.filter((p) => p.online);
  if (online.length === 0) return 0;
  const total = online.reduce((sum, p) => sum + p.charge, 0);
  return Math.floor(total / online.length);
}

/** Below 20 is critical, below 50 is low, everything else is stable. */
function chargeStatus(charge: number): ChargeStatus {
  if (charge < 20) return 'critical';
  if (charge <= 50) return 'low';
  return 'stable';
}

/** Ids of the online panels below `threshold`, in grid order. */
function needsRecharge(panels: readonly Panel[], threshold: number): string[] {
  return panels.filter((p) => p.online && p.charge < threshold).map((p) => p.id);
}
