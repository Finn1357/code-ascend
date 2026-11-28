function inventoryValue(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function restockList(items, threshold) {
  return items
    .filter((item) => item.qty < threshold)
    .map((item) => item.name)
    .sort();
}
