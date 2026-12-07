// Background music: tracks back to back in shuffled order, crossfaded, for as
// long as the table is open. It goes through Web Audio so every track can be
// set to one loudness and dip under speech (an <audio> element's volume can't
// be set on iOS). The tracks are the skin's music cues. Ported from
// roulette-demo's lib/music.ts.
import { ShuffleBag } from "./shuffleBag";

const CROSSFADE_S = 2;
/** Fast to dip under a voice, slow to come back. */
const DUCK_ATTACK_S = 0.12;
const DUCK_RELEASE_S = 0.6;
/** Never boost a quiet track by more than this, dB. */
const MAX_BOOST_DB = 24;

export interface MusicLevels {
  /** Every track is played at this loudness, LUFS. */
  loudness: number;
  /** How far the music dips while someone speaks, dB. */
  duckDb: number;
}

interface Track {
  buffer: AudioBuffer;
  gain: number;
}

const dbToGain = (db: number) => 10 ** (db / 20);

/**
 * Integrated loudness after BS.1770, without its K-weighting and gating:
 * within half a dB of ffmpeg's ebur128 on steady music like these tracks.
 */
function loudnessOf(buffer: AudioBuffer) {
  let power = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i]! * data[i]!;
    power += sum / data.length;
  }
  return -0.691 + 10 * Math.log10(power || 1e-12);
}

/** Equal-power fade: keeps the level steady while two tracks overlap. */
function fadeCurve(gain: number, rising: boolean) {
  const steps = 64;
  return Float32Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1);
    return gain * Math.sin(((rising ? t : 1 - t) * Math.PI) / 2);
  });
}

export class BackgroundMusic {
  private readonly ctx = new AudioContext();
  private readonly duck = this.ctx.createGain();
  private readonly master = this.ctx.createGain();
  private readonly levels: MusicLevels;
  private bag: ShuffleBag<Track> | null = null;
  private nextAt = 0;
  private disposed = false;

  constructor(urls: readonly string[], levels: MusicLevels) {
    this.levels = levels;
    this.duck.connect(this.master).connect(this.ctx.destination);
    // Browsers keep audio suspended until the page has had a click or key
    // press. The game opens from one, but resume on the next just in case.
    window.addEventListener("pointerdown", this.resume);
    window.addEventListener("keydown", this.resume);
    void this.load(urls);
  }

  setMuted(muted: boolean) {
    this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  /** Dips the music while someone speaks. */
  setDucked(ducked: boolean) {
    this.duck.gain.setTargetAtTime(
      ducked ? dbToGain(-this.levels.duckDb) : 1,
      this.ctx.currentTime,
      ducked ? DUCK_ATTACK_S : DUCK_RELEASE_S
    );
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener("pointerdown", this.resume);
    window.removeEventListener("keydown", this.resume);
    void this.ctx.close();
  }

  private readonly resume = () => {
    if (this.ctx.state === "suspended") void this.ctx.resume();
  };

  private async load(urls: readonly string[]) {
    const loaded = await Promise.all(
      urls.map(async (url): Promise<Track | null> => {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const buffer = await this.ctx.decodeAudioData(
            await response.arrayBuffer()
          );
          const boost = this.levels.loudness - loudnessOf(buffer);
          return { buffer, gain: dbToGain(Math.min(boost, MAX_BOOST_DB)) };
        } catch (error) {
          console.warn(`Background music ${url} didn't load:`, error);
          return null;
        }
      })
    );
    const tracks = loaded.filter((track) => track !== null);
    if (this.disposed || tracks.length === 0) return;
    this.bag = new ShuffleBag(tracks);
    this.nextAt = this.ctx.currentTime + 0.1;
    // Keep one track queued behind the one playing; each one that ends
    // queues another. Audio events still arrive in a background tab, where
    // timers would be throttled.
    this.queue();
    this.queue();
  }

  /** Starts the next track at `nextAt`, fading in over the last one's fade-out. */
  private queue() {
    if (this.disposed || !this.bag) return;
    const { buffer, gain } = this.bag.next();
    const at = this.nextAt;
    const length = buffer.duration;
    const fade = Math.min(CROSSFADE_S, length / 4);
    const source = this.ctx.createBufferSource();
    const envelope = this.ctx.createGain();
    source.buffer = buffer;
    envelope.gain.setValueCurveAtTime(fadeCurve(gain, true), at, fade);
    envelope.gain.setValueCurveAtTime(
      fadeCurve(gain, false),
      at + length - fade,
      fade
    );
    source.connect(envelope).connect(this.duck);
    source.onended = () => {
      envelope.disconnect();
      this.queue();
    };
    source.start(at);
    this.nextAt = at + length - fade;
  }
}
