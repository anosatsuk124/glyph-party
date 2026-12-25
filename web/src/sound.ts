import { createSignal } from "solid-js";
import type { SoundEffect } from "../../shared/sound.ts";

export type { SoundEffect };

const storageKey = "glyph-sound";

function loadPreference(): boolean {
  try {
    return localStorage.getItem(storageKey) !== "off";
  } catch {
    return true;
  }
}

const [soundEnabled, setSoundEnabled] = createSignal(loadPreference());

let context: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureContext(): AudioContext | null {
  if (typeof globalThis.AudioContext === "undefined") {
    return null;
  }
  if (!context) {
    try {
      context = new globalThis.AudioContext();
    } catch {
      return null;
    }
  }
  if (context.state === "suspended") {
    context.resume().catch(() => {
      // Ignore autoplay blocks until the next user interaction.
    });
  }
  return context;
}

export function unlockAudio() {
  if (soundEnabled()) {
    ensureContext();
  }
}

export function isSoundEnabled(): boolean {
  return soundEnabled();
}

export function toggleSound(): boolean {
  const next = !soundEnabled();
  setSoundEnabled(next);
  try {
    localStorage.setItem(storageKey, next ? "on" : "off");
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
  if (next) {
    play("tap");
  }
  return next;
}

interface ToneOptions {
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  gain?: number;
  type?: OscillatorType;
}

function tone(ctx: AudioContext, opt: ToneOptions) {
  const now = ctx.currentTime + (opt.delay ?? 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = opt.type ?? "triangle";
  osc.frequency.setValueAtTime(opt.freq, now);
  if (opt.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(opt.endFreq, now + opt.duration);
  }
  const peak = opt.gain ?? 0.14;
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.linearRampToValueAtTime(peak, now + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + opt.duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + opt.duration + 0.015);
}

function cardBrush(ctx: AudioContext) {
  const rate = ctx.sampleRate;
  if (!noiseBuffer || noiseBuffer.sampleRate !== rate) {
    const length = Math.floor(rate * 0.06);
    noiseBuffer = ctx.createBuffer(1, length, rate);
    const channel = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      channel[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1900, ctx.currentTime);
  filter.Q.setValueAtTime(1.4, ctx.currentTime);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.08, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.055);
  source.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  source.start(ctx.currentTime);
}

function playSequence(ctx: AudioContext, effect: SoundEffect) {
  switch (effect) {
    case "tap": {
      tone(ctx, { freq: 540, endFreq: 720, duration: 0.045, gain: 0.08, type: "sine" });
      return;
    }
    case "flip": {
      cardBrush(ctx);
      tone(ctx, { freq: 390, endFreq: 620, duration: 0.065, gain: 0.09, type: "triangle" });
      return;
    }
    case "pick": {
      tone(ctx, { freq: 659.25, duration: 0.06, gain: 0.1, type: "sine" });
      tone(ctx, { freq: 880, delay: 0.05, duration: 0.09, gain: 0.11, type: "sine" });
      return;
    }
    case "correct": {
      // Bright "pin-pon!" quiz chime with gentle bell overtone
      tone(ctx, { freq: 783.99, duration: 0.14, gain: 0.15, type: "triangle" });
      tone(ctx, { freq: 1567.98, duration: 0.11, gain: 0.05, type: "sine" });
      tone(ctx, { freq: 1046.5, delay: 0.1, duration: 0.3, gain: 0.16, type: "triangle" });
      tone(ctx, { freq: 2093, delay: 0.1, duration: 0.24, gain: 0.05, type: "sine" });
      return;
    }
    case "wrong": {
      // Soft playful descending game-show buzzer
      tone(ctx, { freq: 277.18, endFreq: 233.08, duration: 0.13, gain: 0.14, type: "triangle" });
      tone(ctx, { freq: 138.59, endFreq: 116.54, duration: 0.13, gain: 0.08, type: "sine" });
      tone(ctx, {
        freq: 220,
        endFreq: 174.61,
        delay: 0.12,
        duration: 0.21,
        gain: 0.14,
        type: "triangle",
      });
      tone(ctx, {
        freq: 110,
        endFreq: 87.31,
        delay: 0.12,
        duration: 0.21,
        gain: 0.08,
        type: "sine",
      });
      return;
    }
    case "timeout": {
      tone(ctx, { freq: 392, duration: 0.13, gain: 0.11, type: "triangle" });
      tone(ctx, { freq: 311.13, delay: 0.14, duration: 0.24, gain: 0.11, type: "triangle" });
      return;
    }
    case "pair": {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (const [i, freq] of notes.entries()) {
        tone(ctx, { freq, delay: i * 0.065, duration: i === 3 ? 0.28 : 0.13, gain: 0.13 });
      }
      return;
    }
    case "miss": {
      tone(ctx, { freq: 349.23, duration: 0.11, gain: 0.1, type: "sine" });
      tone(ctx, { freq: 277.18, delay: 0.1, duration: 0.16, gain: 0.1, type: "sine" });
      return;
    }
    case "tick": {
      tone(ctx, { freq: 920, endFreq: 760, duration: 0.032, gain: 0.075, type: "sine" });
      return;
    }
    case "start": {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (const [i, freq] of notes.entries()) {
        tone(ctx, {
          freq,
          delay: i * 0.055,
          duration: i === 3 ? 0.24 : 0.1,
          gain: 0.11,
          type: "triangle",
        });
      }
      return;
    }
    case "setEnd": {
      const notes = [392, 523.25, 659.25, 783.99];
      for (const [i, freq] of notes.entries()) {
        tone(ctx, {
          freq,
          delay: i * 0.075,
          duration: i === 3 ? 0.34 : 0.14,
          gain: 0.12,
          type: "triangle",
        });
      }
      return;
    }
    case "finish": {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
      const delays = [0, 0.08, 0.16, 0.25, 0.37, 0.46];
      const durs = [0.11, 0.11, 0.12, 0.16, 0.11, 0.44];
      for (let i = 0; i < fanfare.length; i++) {
        tone(ctx, {
          freq: fanfare[i] ?? 523.25,
          delay: delays[i] ?? 0,
          duration: durs[i] ?? 0.15,
          gain: 0.13,
          type: "triangle",
        });
      }
      tone(ctx, { freq: 523.25, delay: 0.46, duration: 0.44, gain: 0.07, type: "sine" });
      tone(ctx, { freq: 659.25, delay: 0.46, duration: 0.44, gain: 0.07, type: "sine" });
      return;
    }
    case "join": {
      tone(ctx, { freq: 587.33, duration: 0.08, gain: 0.09, type: "sine" });
      tone(ctx, { freq: 880, delay: 0.065, duration: 0.12, gain: 0.1, type: "sine" });
      return;
    }
    default: {
      return;
    }
  }
}

export function play(effect: SoundEffect) {
  if (!soundEnabled()) {
    return;
  }
  const ctx = ensureContext();
  if (!ctx) {
    return;
  }
  if (ctx.state === "running") {
    playSequence(ctx, effect);
    return;
  }
  if (ctx.state === "suspended") {
    const requestedAt = performance.now();
    ctx
      .resume()
      .then(() => {
        if (soundEnabled() && ctx.state === "running" && performance.now() - requestedAt < 150) {
          playSequence(ctx, effect);
        }
      })
      .catch(() => {
        // Ignore autoplay blocks until the next user interaction.
      });
  }
}
