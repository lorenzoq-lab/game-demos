"use client";
// Bato Bato Pick's sounds, made in the browser with the Web Audio API rather
// than played from files, until the designer's arrive: a wooden tok for the
// buttons, a stone thump and bronze ring for Place Bet and Lock Selection, a
// swish for a card played, the round's timer ticking each second (sharper in
// its last three), bronze bells for a round won, lost or tied, and for the
// match a kulintang run with coins when it's won, a low agung gong when it's
// lost. What to play and when is worked out from the view (cuesFor); the
// panel plays it only while the player's Sound setting is on. Without Web
// Audio (old browsers, the tests) nothing plays.
import { useEffect, useRef } from "react";
import type { GameView, RevealView } from "../rules/view";

export type Cue =
  | "click"
  | "heavy"
  | "card"
  | "tick"
  | "tock"
  | "roundWon"
  | "roundLost"
  | "roundTie"
  | "matchWon"
  | "matchLost"
  | "refund";

/** The round's last seconds that tock rather than tick. */
export const TOCK_FROM = 3;

// ---- what to play, and when ----

/** Where the viewer's match stands at one moment, as far as sound goes. */
export interface Moment {
  /** The match's number, or null without one. */
  match: number | null;
  ended: boolean;
  /** The last revealed round's number. */
  reveal: number | null;
  /** The whole seconds left while the round's timer runs, else null. */
  second: number | null;
}

export function momentOf(game: GameView | null, now: number): Moment {
  if (!game) return { match: null, ended: false, reveal: null, second: null };
  const round = game.round;
  const showReveal = game.lastRound !== null && (!round || now < round.opensAt);
  const running =
    game.phase === "in_round" &&
    round !== null &&
    !showReveal &&
    now >= round.opensAt &&
    now < round.deadline;
  return {
    match: game.no,
    ended: game.phase === "ended",
    reveal: game.lastRound?.round ?? null,
    second: running ? Math.ceil((round.deadline - now) / 1000) : null,
  };
}

/** A revealed round, for the viewer's side. */
export function revealCue(reveal: RevealView, mine: number): Cue {
  if (reveal.loser === null) return "roundTie";
  return reveal.loser === mine ? "roundLost" : "roundWon";
}

/** An ended match, for the viewer. */
export function endCue(game: GameView): Cue {
  if (game.winner === null) return "refund";
  return (game.yourPayout ?? 0) > 0 ? "matchWon" : "matchLost";
}

/**
 * The cues between two moments of the viewer's match: its end (alone, over
 * its last round's), a newly revealed round, and a tick each time the round's
 * timer passes a whole second.
 */
export function cuesFor(
  before: Moment,
  after: Moment,
  game: GameView | null
): Cue[] {
  if (!game || game.yourSide === -1 || after.match === null) return [];
  const same = before.match === after.match;
  if (after.ended) return same && before.ended ? [] : [endCue(game)];
  const cues: Cue[] = [];
  if (
    game.lastRound &&
    after.reveal !== null &&
    (!same || before.reveal !== after.reveal)
  )
    cues.push(revealCue(game.lastRound, game.yourSide));
  if (after.second !== null && (!same || after.second !== before.second))
    cues.push(after.second <= TOCK_FROM ? "tock" : "tick");
  return cues;
}

/**
 * Plays the cues the viewer's match calls for as it moves on, through
 * `play`. What stood when the panel opened plays nothing.
 */
export function useGameSounds(
  game: GameView | null,
  now: number,
  play: (cue: Cue) => void
): void {
  const last = useRef<Moment | null>(null);
  const moment = momentOf(game, now);
  useEffect(() => {
    const before = last.current;
    last.current = moment;
    if (before) for (const cue of cuesFor(before, moment, game)) play(cue);
  });
}

/** The cue a button asks for by its `data-sound`: a tok unless it says. */
export function buttonCue(sound: string | undefined): Cue {
  return sound === "heavy" || sound === "card" ? sound : "click";
}

// ---- making them ----

interface Audio {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
}

let audio: Audio | null = null;

/** The page's one audio graph, made on the first cue (a click, so allowed). */
function graph(): Audio | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!audio) {
    const ctx = new AudioContext();
    const out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    audio = { ctx, out, noise };
  }
  if (audio.ctx.state === "suspended") void audio.ctx.resume();
  return audio;
}

/** One oscillator's note: a quick attack, an exponential fall. */
function tone(
  a: Audio,
  {
    at = 0,
    freq,
    to,
    type = "sine",
    gain,
    decay,
    attack = 0.004,
  }: {
    at?: number;
    freq: number;
    /** Where its pitch slides to over its decay. */
    to?: number;
    type?: OscillatorType;
    gain: number;
    decay: number;
    attack?: number;
  }
): void {
  const t = a.ctx.currentTime + at;
  const osc = a.ctx.createOscillator();
  const env = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + decay);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  osc.connect(env).connect(a.out);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

/** A burst of filtered noise; its filter may sweep to `to`. */
function hiss(
  a: Audio,
  {
    at = 0,
    filter = "bandpass",
    freq,
    to,
    q = 1,
    gain,
    decay,
    attack = 0.003,
  }: {
    at?: number;
    filter?: BiquadFilterType;
    freq: number;
    to?: number;
    q?: number;
    gain: number;
    decay: number;
    attack?: number;
  }
): void {
  const t = a.ctx.currentTime + at;
  const src = a.ctx.createBufferSource();
  src.buffer = a.noise;
  const bq = a.ctx.createBiquadFilter();
  bq.type = filter;
  bq.Q.value = q;
  bq.frequency.setValueAtTime(freq, t);
  if (to) bq.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  const env = a.ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  src.connect(bq).connect(env).connect(a.out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + attack + decay + 0.05);
}

/**
 * A bossed bronze gong (kulintang, or the agung when low): its fundamental
 * with the bronze's higher partials, which die away first, and a soft strike.
 */
function bell(
  a: Audio,
  freq: number,
  { at = 0, gain, decay }: { at?: number; gain: number; decay: number }
): void {
  tone(a, { at, freq, gain, decay });
  tone(a, { at, freq: freq * 1.003, gain: gain * 0.4, decay: decay * 0.9 });
  tone(a, { at, freq: freq * 2.01, gain: gain * 0.3, decay: decay * 0.45 });
  tone(a, { at, freq: freq * 3.02, gain: gain * 0.12, decay: decay * 0.25 });
  hiss(a, { at, freq: freq * 4, q: 2, gain: gain * 0.25, decay: 0.03 });
}

/** The kulintang's pentatonic run, up to the octave. */
const RUN = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

const SOUNDS: Record<Cue, (a: Audio) => void> = {
  click: (a) => {
    tone(a, { freq: 880, to: 560, gain: 0.16, decay: 0.06 });
    hiss(a, { freq: 2800, q: 1.2, gain: 0.07, decay: 0.02 });
  },
  heavy: (a) => {
    tone(a, { freq: 150, to: 55, gain: 0.4, decay: 0.28 });
    hiss(a, { filter: "lowpass", freq: 900, gain: 0.16, decay: 0.08 });
    bell(a, 329.63, { at: 0.02, gain: 0.1, decay: 0.9 });
  },
  card: (a) => {
    hiss(a, { freq: 700, to: 3200, q: 0.8, gain: 0.14, decay: 0.12 });
    tone(a, { at: 0.11, freq: 520, to: 300, gain: 0.12, decay: 0.05 });
  },
  tick: (a) => {
    tone(a, { freq: 1750, to: 1500, gain: 0.07, decay: 0.035 });
    hiss(a, { freq: 3200, q: 3, gain: 0.03, decay: 0.012 });
  },
  tock: (a) => {
    tone(a, { freq: 1180, to: 980, gain: 0.14, decay: 0.06 });
    tone(a, { freq: 2360, gain: 0.04, decay: 0.03 });
    tone(a, { freq: 90, to: 60, gain: 0.18, decay: 0.12 });
  },
  roundWon: (a) => {
    bell(a, 783.99, { gain: 0.16, decay: 0.45 });
    bell(a, 1174.66, { at: 0.1, gain: 0.16, decay: 0.8 });
  },
  roundLost: (a) => {
    tone(a, { freq: 120, to: 60, gain: 0.3, decay: 0.25 });
    bell(a, 415.3, { gain: 0.1, decay: 0.35 });
    bell(a, 311.13, { at: 0.14, gain: 0.11, decay: 0.7 });
  },
  roundTie: (a) => {
    bell(a, 587.33, { gain: 0.11, decay: 0.4 });
    bell(a, 587.33, { at: 0.12, gain: 0.08, decay: 0.5 });
  },
  matchWon: (a) => {
    RUN.forEach((freq, i) =>
      bell(a, freq, {
        at: i * 0.075,
        gain: 0.13,
        decay: i === RUN.length - 1 ? 1.6 : 0.5,
      })
    );
    bell(a, 1567.98, { at: 0.45, gain: 0.07, decay: 1.4 });
    // the coins
    for (let i = 0; i < 9; i++)
      tone(a, {
        at: 0.5 + i * 0.055 + Math.random() * 0.03,
        freq: 2600 + Math.random() * 1800,
        type: "triangle",
        gain: 0.035,
        decay: 0.09,
      });
  },
  matchLost: (a) => {
    bell(a, 97.99, { gain: 0.38, decay: 2.8 });
    tone(a, { freq: 60, to: 40, gain: 0.3, decay: 0.5 });
    [392, 349.23, 311.13, 261.63].forEach((freq, i) =>
      bell(a, freq, { at: 0.2 + i * 0.2, gain: 0.08, decay: 0.6 })
    );
  },
  refund: (a) => {
    bell(a, 523.25, { gain: 0.11, decay: 0.4 });
    bell(a, 659.25, { at: 0.12, gain: 0.11, decay: 0.6 });
  },
};

/** Plays a cue now, if the browser can. */
export function playCue(cue: Cue): void {
  const a = graph();
  if (a) SOUNDS[cue](a);
}
