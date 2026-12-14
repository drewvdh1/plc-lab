// Progress saved in this browser (localStorage). Falls back to memory if storage is blocked.
const KEY = "plcLab.v1";
let mem = { done: {}, checkpoints: {}, srs: {} };

export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) mem = Object.assign(mem, JSON.parse(raw)); } catch (e) { /* storage blocked */ }
  return mem;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* storage blocked */ } }

export const isDone = id => !!mem.done[id];
export function markDone(id, score) { mem.done[id] = { at: Date.now(), score }; save(); }
export function recordCheckpoint(id, score, total) {
  const prev = mem.checkpoints[id] || { best: 0, tries: 0 };
  mem.checkpoints[id] = { best: Math.max(prev.best, score / total), tries: prev.tries + 1, last: Date.now() };
  save();
}
export function reset() { mem = { done: {}, checkpoints: {}, srs: {} }; save(); }
export const state = () => mem;
