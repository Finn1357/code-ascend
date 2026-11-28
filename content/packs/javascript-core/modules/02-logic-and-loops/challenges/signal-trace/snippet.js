const signal = [4, 1, 6, 3];
let total = 0;
for (let i = 0; i < signal.length; i += 2) {
  total += signal[i];
  console.log(i, total);
}
let n = 3;
while (n > 0) {
  n--;
}
console.log('done', n, total);
