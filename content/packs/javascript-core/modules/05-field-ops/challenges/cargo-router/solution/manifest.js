// "id;weight;zone" lines → [{ id, weight, zone }]. Weights are numbers, zones upper-case. Empty lines are skipped.
function parseManifest(text) {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [id, weight, zone] = line.split(';');
      return { id: id.trim(), weight: Number(weight), zone: zone.trim().toUpperCase() };
    });
}

module.exports = { parseManifest };
