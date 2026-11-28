// MISSION: STATUS LIGHT

type Status = 'online' | 'degraded' | 'offline';
type Light = 'green' | 'amber' | 'red';

/** statusLight('online') → 'green', 'degraded' → 'amber', 'offline' → 'red' */
function statusLight(status: Status): Light {
  return 'green';
}

/**
 * worstStatus(['online', 'offline', 'degraded']) → 'offline'
 * Severity: online < degraded < offline. An empty list counts as 'online'.
 */
function worstStatus(statuses: Status[]): Status {
  return 'online';
}
