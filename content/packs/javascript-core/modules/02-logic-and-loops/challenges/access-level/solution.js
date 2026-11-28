function accessLevel(clearance, revoked) {
  if (revoked || typeof clearance !== 'number') {
    return 'DENIED';
  }
  if (clearance >= 5) {
    return 'CORE';
  } else if (clearance >= 2) {
    return 'LAB';
  }
  return 'LOBBY';
}
