class Lamp {
  constructor(name) {
    this.name = name;
    this.on = false;
  }

  toggle() {
    this.on = !this.on;
    return `${this.name}:${this.on ? 'on' : 'off'}`;
  }

  later() {
    return () => this.toggle();
  }
}

const a = new Lamp('A');
const b = a;
console.log(a.toggle(), b.toggle());

const fn = a.later();
console.log(fn());

const borrowed = { name: 'B', on: true, toggle: a.toggle };
console.log(borrowed.toggle());

const loose = a.toggle;
try {
  loose();
} catch (error) {
  console.log(error.name);
}
console.log(typeof Lamp, a instanceof Lamp, Object.keys(a).join(','));
