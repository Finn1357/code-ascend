function formatCallsign(name, level) {
  const label = name.trim().toUpperCase();
  const lv = String(level).padStart(2, '0');
  return `${label} // LV ${lv}`;
}
