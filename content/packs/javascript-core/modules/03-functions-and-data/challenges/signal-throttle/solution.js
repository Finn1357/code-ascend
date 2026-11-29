/**
 * Returns send(now): true when the message may go out (fewer than `limit` accepted messages in the
 * last `windowMs` milliseconds), false otherwise. Rejected messages do not count.
 */
function makeThrottle(limit, windowMs) {
  const accepted = [];
  const send = (now) => {
    while (accepted.length > 0 && now - accepted[0] >= windowMs) accepted.shift();
    if (accepted.length >= limit) return false;
    accepted.push(now);
    return true;
  };
  send.pending = () => accepted.length;
  return send;
}
