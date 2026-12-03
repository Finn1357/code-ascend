const settings = {
  volume: 7,
  muted: undefined,
  theme: 'neon',
  limits: [1, undefined, 3],
  ratio: 0 / 0,
};
const text = JSON.stringify(settings);
console.log(text);

const copy = JSON.parse(text);
console.log('muted' in copy, copy.limits.length, copy.ratio);

console.log(JSON.stringify('7') === '7', JSON.parse('7') === 7);
console.log(JSON.stringify({ when: new Date(0), tags: new Set(['a']) }));
