// LOOP CAPTURE — every alarm button triggers the same alarm, and the ticket counters of two docks count together.

function makeAlarmButtons(zones) {
  const buttons = [];
  for (var i = 0; i < zones.length; i++) {
    buttons.push(() => `ALARM ${i + 1}: ${zones[i]}`);
  }
  return buttons;
}

let issued = 0;
function makeTicketCounter(dock) {
  return () => {
    issued += 1;
    return `${dock}-${issued}`;
  };
}
