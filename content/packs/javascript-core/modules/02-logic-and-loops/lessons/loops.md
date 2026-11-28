---
id: loops
title: Loops
skills: [js.loops]
minutes: 10
summary: Repeat work with for, for...of and while — and track results while you go.
---

The classic `for` loop has three parts: start, condition, step.

```js run
for (let i = 0; i < 3; i++) {
  console.log('tick', i);
}
```

```output
tick 0
tick 1
tick 2
```

`i++` adds one. The loop runs while `i < 3` is true, so it stops **before** 3 — the same off-by-one trap as in every language.

## for...of — one element at a time

When you need the elements and not the positions, `for...of` reads best:

```js run
const sectors = ['N7', 'S1', 'E4'];
for (const sector of sectors) {
  console.log(`Scanning ${sector}`);
}
console.log(sectors.length);
```

```output
Scanning N7
Scanning S1
Scanning E4
3
```

## while — repeat until something changes

`while` repeats as long as its condition holds. Something inside the loop must eventually make it false.

```js run
let fuel = 10;
let jumps = 0;
while (fuel >= 3) {
  fuel -= 3;
  jumps++;
}
console.log(jumps, fuel);
```

```output
3 1
```

:::warning
If nothing in the body changes the condition, the loop never ends. CODE//ASCEND stops such runs after a few seconds and tells you which test was stuck.
:::

## Tracking a result

Many loops keep a running result: a total, a counter or the best value so far.

```js run
const readings = [3, 8, 2, 9];
let max = readings[0];
for (const r of readings) {
  if (r > max) {
    max = r;
  }
}
console.log('peak', max);
```

```output
peak 9
```

:::check
? How many times does `for (let i = 1; i < 4; i++)` run its body?
- 4
- [x] 3
- 2
- Forever
> `i` takes the values 1, 2 and 3. At 4 the condition is false.
:::

:::check
? Which loop fits best when you only need each element of an array?
- `while (true)`
- [x] `for (const item of items)`
- `for (let i = 0; i <= items.length; i++)`
- A `do...while` loop
> `for...of` hands you the elements directly. The third option even reads one position too far.
:::

:::check
? Why does `let n = 3; while (n > 0) { console.log(n); }` never stop?
- `console.log` is not allowed in loops
- [x] Nothing changes `n`, so `n > 0` stays true
- `while` needs a `break`
- `let` cannot be used with `while`
> The body never changes `n`. Adding `n--` makes the loop end after three rounds.
:::
