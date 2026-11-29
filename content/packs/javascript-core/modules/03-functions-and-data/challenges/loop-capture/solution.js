// LOOP CAPTURE — repaired.

function makeAlarmButtons(zones) {
  const buttons = [];
  for (let i = 0; i < zones.length; i++) {
    buttons.push(() => `ALARM ${i + 1}: ${zones[i]}`);
  }
  return buttons;
}

function makeTicketCounter(dock) {
  let issued = 0;
  return () => {
    issued += 1;
    return `${dock}-${issued}`;
  };
}
