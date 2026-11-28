// MISSION: ACCESS LEVEL
// The door controller decides who gets where.
//
// accessLevel(clearance, revoked) returns, checked in this order:
//   'DENIED'  if revoked is true, or clearance is not a number
//   'CORE'    if clearance >= 5
//   'LAB'     if clearance >= 2
//   'LOBBY'   otherwise

function accessLevel(clearance, revoked) {
  return 'LOBBY';
}
