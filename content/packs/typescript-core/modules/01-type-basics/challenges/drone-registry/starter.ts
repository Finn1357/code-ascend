// MISSION: DRONE REGISTRY

interface Drone {
  id: string;
  battery: number;
  tags?: string[];
}

/**
 * describeDrone({ id: 'D-7', battery: 82, tags: ['scout', 'relay'] }) → 'D-7 [82%] scout,relay'
 * No tags (missing or empty) → 'D-7 [82%] untagged'
 */
function describeDrone(drone: Drone): string {
  return '';
}

/** lowBattery(drones, 50) → ids of all drones with battery below 50, in order */
function lowBattery(drones: Drone[], threshold: number): string[] {
  return [];
}
