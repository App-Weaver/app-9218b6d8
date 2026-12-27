"use client";

const MUTE_KEY = "tinsel-sketch-muted";

let audioCtx: AudioContext | null = null;
let heartStreak = 0;
let lastHeartTime = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
}

export function triggerHaptic(pattern: number | number[] = 12): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported environments
    }
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "triangle",
  volume = 0.12,
  delay = 0,
) {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTapSound() {
  playTone(587.33, 0.06, "sine", 0.08);
  triggerHaptic(8);
}

export function playJoinChime() {
  playTone(523.25, 0.12, "triangle", 0.11, 0);
  playTone(659.25, 0.14, "triangle", 0.11, 0.08);
  playTone(783.99, 0.18, "triangle", 0.11, 0.16);
  triggerHaptic(15);
}

export function playTurnStartSound() {
  playTone(587.33, 0.11, "triangle", 0.12, 0);
  playTone(880.0, 0.2, "sine", 0.12, 0.09);
  triggerHaptic([15, 30, 15]);
}

export function playSubmitSound() {
  playTone(523.25, 0.1, "triangle", 0.11, 0);
  playTone(783.99, 0.14, "triangle", 0.12, 0.07);
  playTone(1046.5, 0.2, "sine", 0.1, 0.14);
  triggerHaptic(20);
}

export function playTickSound(urgent = false) {
  playTone(urgent ? 880 : 660, 0.05, "sine", urgent ? 0.09 : 0.05);
}

export function playPolaroidFlipSound() {
  playTone(440, 0.08, "triangle", 0.09, 0);
  playTone(659.25, 0.14, "sine", 0.11, 0.06);
  triggerHaptic(12);
}

export function playHeartPopSound() {
  const now = Date.now();
  if (now - lastHeartTime < 2200) {
    heartStreak = Math.min(heartStreak + 1, 8);
  } else {
    heartStreak = 0;
  }
  lastHeartTime = now;

  // Ascend by +2 semitones per combo tap
  const baseFreq = 523.25 * Math.pow(2, (heartStreak * 2) / 12);
  playTone(baseFreq, 0.1, "sine", 0.13, 0);
  playTone(baseFreq * 1.25, 0.14, "triangle", 0.1, 0.05);
  triggerHaptic(16);
}

export function playAwardsFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.22, "triangle", 0.12, idx * 0.09);
  });
  triggerHaptic([20, 40, 30]);
}
