// Tiny WebAudio bleeps — no audio files, nothing fetched. Every call is
// guarded: with no user gesture yet (headless screenshots) it stays silent.

let ctx = null;
function audio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

export function blip(freq, dur, type, gain) {
  const ac = audio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.05, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  } catch { /* sound is decoration, never a failure */ }
}

export function whistle(times) {
  for (let i = 0; i < (times || 1); i++) {
    setTimeout(() => blip(2200, 0.18, 'square', 0.03), i * 220);
  }
}
