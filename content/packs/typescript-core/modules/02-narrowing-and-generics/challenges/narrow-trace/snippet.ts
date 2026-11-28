function inspect(value: string | number | boolean | null): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'number') {
    return `num:${value * 2}`;
  }
  if (typeof value === 'string') {
    return `str:${value.length}`;
  }
  return value ? 'yes' : 'no';
}

const inputs: (string | number | boolean | null)[] = [21, 'grid', false, null, ''];
for (const input of inputs) {
  console.log(inspect(input));
}
