type Status = 'online' | 'degraded' | 'offline';
type Light = 'green' | 'amber' | 'red';

function statusLight(status: Status): Light {
  switch (status) {
    case 'online':
      return 'green';
    case 'degraded':
      return 'amber';
    case 'offline':
      return 'red';
  }
}

const SEVERITY: Record<Status, number> = { online: 0, degraded: 1, offline: 2 };

function worstStatus(statuses: Status[]): Status {
  let worst: Status = 'online';
  for (const status of statuses) {
    if (SEVERITY[status] > SEVERITY[worst]) {
      worst = status;
    }
  }
  return worst;
}
