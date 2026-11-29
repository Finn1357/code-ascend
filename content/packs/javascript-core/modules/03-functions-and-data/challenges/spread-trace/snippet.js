const base = { hull: 100, crew: ['ada'] };
const ship = { ...base, hull: 80 };
ship.crew.push('kai');
const { hull, shields = 0, ...rest } = ship;
console.log(base.hull, ship.hull);
console.log(base.crew.length);
console.log(hull, shields, Object.keys(rest));
const [lead, ...others] = [...ship.crew, 'ix'];
console.log(lead, others.length);
