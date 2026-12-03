// MISSION: SAVE FILE
// Complete serialize() and restore(). Only the four lines marked TODO need changes.

function serialize(state) {
  return JSON.stringify({
    name: state.name,
    level: state.level,
    visited: [...state.visited],
    lastSeen: state.lastSeen,
  });
}

function restore(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  return {
    name: data.name,
    level: data.level,
    visited: new Set(data.visited),
    lastSeen: new Date(data.lastSeen),
  };
}
