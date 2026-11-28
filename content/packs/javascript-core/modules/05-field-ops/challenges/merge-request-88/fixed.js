function findItem(items, id) {
  for (let i = 0; i < items.length; i++) {
    if (items[i].id === id) return items[i];
  }
  return null;
}

function totalWeight(items) {
  let total = 0;
  for (const item of items) {
    total += item.weight;
  }
  return total;
}

function parseManifest(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`Invalid manifest: ${e.message}`);
  }
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function renderLabel(item) {
  return '<b>' + escapeHtml(item.name) + '</b>';
}
