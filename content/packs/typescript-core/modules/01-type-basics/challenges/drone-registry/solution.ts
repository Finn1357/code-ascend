interface Drone {
  id: string;
  battery: number;
  tags?: string[];
}

function describeDrone(drone: Drone): string {
  const tags = drone.tags && drone.tags.length > 0 ? drone.tags.join(',') : 'untagged';
  return `${drone.id} [${drone.battery}%] ${tags}`;
}

function lowBattery(drones: Drone[], threshold: number): string[] {
  return drones.filter((drone) => drone.battery < threshold).map((drone) => drone.id);
}
