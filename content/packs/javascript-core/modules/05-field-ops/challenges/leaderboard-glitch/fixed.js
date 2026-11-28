const scores = [9, 100, 25, 3];

function topScore(list) {
  return Math.max(...list);
}

function podium(list) {
  return [...list].sort((a, b) => b - a).slice(0, 3);
}

console.log('top:', topScore(scores));
console.log('podium:', podium(scores).join(', '));
console.log('stored:', scores.join(', '));
