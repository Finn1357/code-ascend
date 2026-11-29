const log = (msg) => console.log(msg);
log('1');
setTimeout(() => {
  log('2');
  Promise.resolve().then(() => log('3'));
}, 0);
setTimeout(() => log('4'), 0);
Promise.resolve()
  .then(() => log('5'))
  .then(() => log('6'));
(async () => {
  log('7');
  await undefined;
  log('8');
})();
log('9');
