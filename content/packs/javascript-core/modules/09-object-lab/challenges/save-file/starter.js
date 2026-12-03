// MISSION: SAVE FILE
// Complete serialize() and restore(). Only the four lines marked TODO need changes.

function serialize(state) {
  return JSON.stringify({
    name: state.name,
    level: state.level,
    // TODO: a Set does not survive JSON.stringify — store its values as an array
    visited: state.visited,
    lastSeen: state.lastSeen,
  });
}

function restore(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    // TODO: a broken save file is not an emergency — return null instead of crashing
    throw error;
  }
  return {
    name: data.name,
    level: data.level,
    // TODO: turn the array back into a Set
    visited: data.visited,
    // TODO: turn the ISO text back into a Date
    lastSeen: data.lastSeen,
  };
}
