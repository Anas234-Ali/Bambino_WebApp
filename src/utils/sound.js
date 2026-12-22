/**
 * Gentle boutique Web Audio API sound generator.
 * No external large files needed, zero autoplay errors, respects user toggle.
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq, endFreq, duration = 0.16, type = 'sine', gain = 0.08, delay = 0 }) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(gain, now + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSound(soundType) {
  try {
    switch (soundType) {
      case 'cart':
        playTone({ freq: 523.25, endFreq: 659.25, duration: 0.12, gain: 0.075 });
        playTone({ freq: 783.99, duration: 0.18, gain: 0.06, delay: 0.08 });
        break;
      case 'wishlist':
        playTone({ freq: 659.25, duration: 0.13, gain: 0.055 });
        playTone({ freq: 880, duration: 0.2, gain: 0.05, delay: 0.07 });
        break;
      case 'order':
        playTone({ freq: 523.25, duration: 0.14, gain: 0.07 });
        playTone({ freq: 659.25, duration: 0.14, gain: 0.07, delay: 0.1 });
        playTone({ freq: 783.99, duration: 0.16, gain: 0.07, delay: 0.2 });
        playTone({ freq: 1046.5, duration: 0.32, gain: 0.08, delay: 0.3 });
        break;
      case 'notification':
        playTone({ freq: 740, endFreq: 880, duration: 0.16, type: 'triangle', gain: 0.09 });
        playTone({ freq: 987.77, duration: 0.28, type: 'triangle', gain: 0.085, delay: 0.14 });
        break;
      default:
        playTone({ freq: 600, duration: 0.1, gain: 0.04 });
    }
  } catch {
    // Gracefully ignore browser audio restrictions
  }
}
