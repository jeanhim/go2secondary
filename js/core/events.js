/* ==========================================================================
   Core Pub/Sub Event Bus — Decoupled cross-tab notifications
   ========================================================================== */

const listeners = new Map();

export function on(eventName, handler) {
  if (typeof handler !== 'function') return () => {};
  let set = listeners.get(eventName);
  if (!set) {
    set = new Set();
    listeners.set(eventName, set);
  }
  set.add(handler);
  return () => off(eventName, handler);
}

export function off(eventName, handler) {
  const set = listeners.get(eventName);
  if (!set) return;
  set.delete(handler);
  if (set.size === 0) {
    listeners.delete(eventName);
  }
}

export function emit(eventName, payload) {
  const set = listeners.get(eventName);
  if (!set) return;
  set.forEach(handler => {
    handler(payload);
  });
}
