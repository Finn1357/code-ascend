---
id: async-and-the-event-loop
title: Promises, async/await & the Event Loop
skills: [js.async, js.functions]
minutes: 16
summary: Work that finishes later — promises, async functions, error handling, parallel waiting, and the order in which JavaScript runs it all.
---

Some work finishes **later**: a network request, a timer, a file read. JavaScript does not stop and wait — it keeps running and comes back when the result is there. A **promise** is the object that stands for such a future result, and `async` / `await` lets you write code that uses it almost like normal, step-by-step code.

## Promises and await

```js run
function scan(sector) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(`sector ${sector}: clear`), 10);
  });
}

async function patrol() {
  console.log('patrol start');
  const first = await scan(1);
  console.log(first);
  const second = await scan(2);
  console.log(second);
  return 'patrol done';
}

patrol().then((result) => console.log(result));
console.log('meanwhile, the main program continues');
```

```output
patrol start
meanwhile, the main program continues
sector 1: clear
sector 2: clear
patrol done
```

:::breakdown
```js
const first = await scan(1);
```
- `scan(1)` — starts the work and returns a **promise** immediately — not the result.
- `await` — pauses *this async function* until the promise settles, then gives you its value. The rest of the program keeps running in the meantime.
- `const first =` — receives the resolved value: `"sector 1: clear"`.
:::

`await` only works inside an `async function` — and an async function always returns a promise. That is why the last line of the program ran **before** the patrol finished.

## Errors: try / catch with await

A rejected promise throws at the `await`. Handle it like any other error:

```js run
async function dock(ship) {
  if (ship === 'ghost') throw new Error(`${ship}: no transponder`);
  return `${ship} docked`;
}

async function main() {
  for (const ship of ['nomad', 'ghost', 'vex']) {
    try {
      console.log(await dock(ship));
    } catch (error) {
      console.log('refused —', error.message);
    }
  }
}
main();
```

```output
nomad docked
refused — ghost: no transponder
vex docked
```

## Waiting in parallel

`await` in a loop waits for one thing after the other. When the jobs do not depend on each other, start them all and wait **once**:

```js run
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
let running = 0;
let peak = 0;
async function job(name) {
  running += 1;
  peak = Math.max(peak, running);
  await delay(10);
  running -= 1;
  return name;
}

async function main() {
  const results = await Promise.all(['A', 'B', 'C'].map(job));
  console.log(results, '— jobs running at the same time:', peak);

  const settled = await Promise.allSettled([delay(5, 'ok'), Promise.reject(new Error('lost'))]);
  console.log(settled.map((s) => s.status));
}
main();
```

```output
[ 'A', 'B', 'C' ] — jobs running at the same time: 3
[ 'fulfilled', 'rejected' ]
```

`Promise.all` fails as soon as one promise fails; `Promise.allSettled` waits for all of them and reports each result.

## The event loop

JavaScript runs one piece of code at a time. Finished async work waits in **queues** until the current code is done:

1. the current synchronous code runs to the end
2. then **all microtasks** run — promise callbacks, the code after an `await`, `queueMicrotask`
3. then the next **task** — for example a timer callback (`setTimeout`) — and after it, all microtasks again

```js run
console.log('A sync');
setTimeout(() => console.log('E timer'), 0);
Promise.resolve().then(() => console.log('C microtask'));
(async () => {
  console.log('B async function starts synchronously');
  await null;
  console.log('D after await');
})();
console.log('A2 sync end');
```

```output
A sync
B async function starts synchronously
A2 sync end
C microtask
D after await
E timer
```

A timer with `0` ms still waits until every microtask is done. That is why "0 ms" never means "right now".

:::try
Press **Experiment** on the block above and add a second `setTimeout` with `0` and a `.then` inside the first timer. Write down the order you expect, then run it.
:::

## Common mistakes

:::mistake
**A missing `await`.** `const result = fetchStatus();` without `await` gives you a *promise*, not the status. The code keeps running with a `Promise { <pending> }` and fails later in a confusing place. If a function is `async` or returns a promise, `await` it (or return the promise).
:::

:::mistake
**`forEach` with an async callback.** `items.forEach(async (item) => { await save(item); })` starts every save and returns immediately — `forEach` does not wait for promises. Use `for (const item of items) await save(item);` (one after the other) or `await Promise.all(items.map(save))` (in parallel).
:::

:::mistake
**Unhandled rejections.** A rejected promise that nobody awaits or catches is easy to miss. Every promise should end in an `await` inside `try/catch`, or in a `.catch(...)`.
:::

:::check
? What does `async function f() { return 5; }` return when you call `f()`?
- `5`
- [x] a promise that resolves to `5`
- `undefined`
- an error, because there is no `await`
> An async function always returns a promise. `await f()` gives you the `5`.
:::

:::check
? In which order do these lines print? `setTimeout(() => log('T'), 0); Promise.resolve().then(() => log('P')); log('S');`
- T, P, S
- S, T, P
- [x] S, P, T
- P, S, T
> Synchronous code first, then microtasks (the promise callback), then tasks (the timer).
:::

:::check
? Three independent scans take 1 second each. How long does `await Promise.all([scan(1), scan(2), scan(3)])` take — roughly?
- [x] about 1 second
- about 3 seconds
- about 0 seconds
- it depends on the order of the array
> All three start at once and run at the same time; `Promise.all` waits for the slowest.
:::
