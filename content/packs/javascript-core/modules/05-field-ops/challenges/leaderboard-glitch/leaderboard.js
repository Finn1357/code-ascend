const scores = [9, 100, 25, 3];

function topScore(list) {
  const sorted = list.sort();
  return sorted[sorted.length - 1];
}

function podium(list) {
  return list.sort().reverse().slice(0, 3);
}

console.log('top:', topScore(scores));
console.log('podium:', podium(scores).join(', '));
console.log('stored:', scores.join(', '));
