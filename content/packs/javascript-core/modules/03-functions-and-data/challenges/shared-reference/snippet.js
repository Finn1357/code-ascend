const base = { name: 'relay', ports: [1, 2] };
const copy = { ...base };
copy.name = 'backup';
copy.ports.push(3);
const deep = structuredClone(base);
deep.ports.push(4);
console.log(base.name, copy.name);
console.log(base.ports.length, copy.ports.length, deep.ports.length);
console.log(base.ports === copy.ports);
