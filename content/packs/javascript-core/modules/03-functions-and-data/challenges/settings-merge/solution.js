/** Later layers win; undefined values are ignored; the `display` group is merged one level deep. */
function mergeSettings(defaults, ...layers) {
  let result = { ...defaults, display: { ...defaults.display } };
  for (const layer of layers) {
    const defined = Object.fromEntries(Object.entries(layer).filter(([, value]) => value !== undefined));
    const { display, ...flat } = defined;
    result = { ...result, ...flat, display: { ...result.display, ...display } };
  }
  return result;
}

/** A new object with only the given keys that exist on `object`. */
function pick(object, ...keys) {
  return Object.fromEntries(keys.filter((key) => key in object).map((key) => [key, object[key]]));
}
