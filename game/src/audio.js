// KEBUN SENJA v2 — tiny WebAudio garden sounds: splashes, pops, chimes and
// the critic's fanfare. No audio files; short oscillator phrases, created
// lazily on the first player gesture so the page stays silent until played.

/** Create the sound kit. Calls no-op until the first gesture unlocks audio. */
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type = 'sine', delay = 0, vol = 0.12) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  return {
    /** Toggle sound; returns the new state. */
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    plant() { tone(320, 0.12, 'triangle'); tone(480, 0.1, 'triangle', 0.06); },
    water() { tone(700, 0.08, 'sine', 0, 0.06); tone(520, 0.1, 'sine', 0.07, 0.06); tone(860, 0.07, 'sine', 0.14, 0.05); },
    harvest() { tone(520, 0.1, 'square', 0, 0.06); tone(780, 0.14, 'square', 0.07, 0.06); },
    coin() { tone(988, 0.09, 'square', 0, 0.05); tone(1319, 0.16, 'square', 0.07, 0.05); },
    craft() { tone(440, 0.1, 'triangle'); tone(554, 0.1, 'triangle', 0.08); tone(659, 0.16, 'triangle', 0.16); },
    critic() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', i * 0.09, 0.1)); },
    dayEnd() { tone(392, 0.18, 'sine'); tone(330, 0.24, 'sine', 0.14); },
    error() { tone(180, 0.14, 'sawtooth', 0, 0.05); },
  };
}
