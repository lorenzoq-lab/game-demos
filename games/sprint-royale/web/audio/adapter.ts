// slots-demo's optional Web Audio adapter (its integration/SprintRoyaleAudio.js)
// in TypeScript. No game, payout or Autoplay logic. It reads each clip through
// `source`, by sound cue (assets/files.ts), instead of fetching files by path.

export const AUDIO_IDS = [
  "music-main-loop-v2",
  "music-free-spins-loop",
  "ui-click",
  "bet-up",
  "bet-down",
  "spin-start",
  "reel-stop",
  "three-match",
  "four-five-match",
  "coins",
  "big-win-v2",
  "bonus-trigger",
  "free-spins-trigger",
  "wild-land",
  "scatter-land",
  "feature-end",
  "round-complete",
] as const;
export type AudioId = (typeof AUDIO_IDS)[number];
export type MusicId = "music-main-loop-v2" | "music-free-spins-loop";
export type AudioCelebration =
  | "three_match"
  | "four_five_match"
  | "big_win"
  | "bonus"
  | "free_spins"
  | "feature_end";
export type Bus = "master" | "music" | "sfx";

const MUSIC = new Set<AudioId>(["music-main-loop-v2", "music-free-spins-loop"]);
const CELEBRATIONS: Readonly<Record<AudioCelebration, AudioId>> = {
  three_match: "three-match",
  four_five_match: "four-five-match",
  big_win: "big-win-v2",
  bonus: "bonus-trigger",
  free_spins: "free-spins-trigger",
  feature_end: "feature-end",
};
const clamp = (n: number, a: number, b: number) =>
  Math.min(b, Math.max(a, Number(n) || 0));

type Voice = {
  source: AudioBufferSourceNode;
  volume: GainNode;
  panner?: StereoPannerNode;
  stopped?: boolean;
  id?: AudioId;
};
type PlayOptions = {
  gain?: number;
  rate?: number;
  pan?: number;
  loop?: boolean;
  guard?: () => boolean;
  /** Play only a clip already decoded: a download never delays it. */
  preloadedOnly?: boolean;
};
type Slot = "music";

export type AdapterOptions = {
  /** The clip's encoded bytes. */
  source: (id: AudioId) => Promise<ArrayBuffer>;
  storageKey?: string;
  onError?: (error: unknown) => void;
  master?: number;
  music?: number;
  sfx?: number;
  maxVoices?: number;
};

export class SprintRoyaleAudio {
  muted = false;
  ctx: AudioContext | null = null;
  needsGesture = true;
  private destroyed = false;
  private readonly source: AdapterOptions["source"];
  private readonly storageKey: string;
  private readonly onError: (error: unknown) => void;
  private readonly levels: Record<Bus, number>;
  private readonly maxVoices: number;
  private masterBus?: GainNode;
  private musicBus?: GainNode;
  private sfxBus?: GainNode;
  private readonly buffers = new Map<AudioId, AudioBuffer>();
  private readonly prefetched = new Map<AudioId, Promise<ArrayBuffer>>();
  private readonly loading = new Map<AudioId, Promise<AudioBuffer | null>>();
  private readonly voices = new Set<Voice>();
  private readonly loops = new Map<Slot, Voice>();
  private readonly pendingLoops = new Map<
    Slot,
    { id: AudioId; promise: Promise<boolean> }
  >();
  private readonly versions: Record<Slot, number> = { music: 0 };
  private spinActive = false;
  private spinVersion = 0;
  private epoch = 0;
  /** Moves on whenever gameplay sounds are cleared; older plays are dropped. */
  private gameplayEpoch = 0;
  private celebrationToken = 0;
  private celebration: Voice | null = null;
  private duck = 1;
  private readonly onVisibility = () => {
    if (document.hidden) this.pause();
  };

  constructor({
    source,
    storageKey = "sprint-royale-audio-muted",
    onError = () => {},
    master = 0.85,
    music = 0.22,
    sfx = 0.7,
    maxVoices = 8,
  }: AdapterOptions) {
    this.source = source;
    this.storageKey = storageKey;
    this.onError = onError;
    this.levels = {
      master: clamp(master, 0, 1),
      music: clamp(music, 0, 1),
      sfx: clamp(sfx, 0, 1),
    };
    this.maxVoices = Math.round(clamp(maxVoices, 1, 16));
    try {
      this.muted = localStorage.getItem(storageKey) === "true";
    } catch {
      /* No storage: sound on. */
    }
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /**
   * Probes autoplay on mount; a suspended context without user activation is
   * a pending request, not permission to resume. The game retries from the
   * first permitted interaction, on this same context.
   */
  async unlock(fromGesture = false): Promise<boolean> {
    if (this.destroyed || this.muted || document.hidden) return false;
    try {
      if (!this.ctx) {
        const Context =
          globalThis.AudioContext ??
          (globalThis as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Context) throw new Error("Web Audio is unavailable.");
        const ctx = new Context();
        this.ctx = ctx;
        this.masterBus = ctx.createGain();
        this.musicBus = ctx.createGain();
        this.sfxBus = ctx.createGain();
        this.musicBus.connect(this.masterBus);
        this.sfxBus.connect(this.masterBus);
        this.masterBus.connect(ctx.destination);
        this.masterBus.gain.value = this.muted ? 0 : this.levels.master;
        this.musicBus.gain.value = this.levels.music;
        this.sfxBus.gain.value = this.levels.sfx;
      }
      const epoch = this.epoch;
      if (this.ctx.state !== "running") {
        const activation = (
          navigator as { userActivation?: { hasBeenActive: boolean } }
        ).userActivation;
        if (!fromGesture && !activation?.hasBeenActive) {
          this.needsGesture = true;
          return false;
        }
        await this.ctx.resume();
      }
      if (this.destroyed || epoch !== this.epoch || document.hidden)
        return false;
      this.needsGesture = this.ctx.state !== "running";
      return !this.needsGesture;
    } catch (error) {
      this.error(error);
      return false;
    }
  }

  async load(ids: readonly AudioId[] = AUDIO_IDS): Promise<boolean> {
    if (!this.ctx || this.destroyed) return false;
    const results = await Promise.all(ids.map((id) => this.buffer(id)));
    return results.every(Boolean);
  }

  /**
   * Before the first Play, fetches encoded clips without creating a context
   * or trying to play.
   */
  prefetch(ids: readonly AudioId[]) {
    if (this.destroyed || this.muted) return;
    for (const id of ids) {
      if (
        !AUDIO_IDS.includes(id) ||
        this.buffers.has(id) ||
        this.loading.has(id) ||
        this.prefetched.has(id)
      )
        continue;
      const request = this.source(id);
      this.prefetched.set(id, request);
      void request.catch(() => this.prefetched.delete(id));
    }
  }

  private async buffer(id: AudioId): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    if (!AUDIO_IDS.includes(id) || !ctx || this.destroyed) return null;
    const ready = this.buffers.get(id);
    if (ready) return ready;
    const inFlight = this.loading.get(id);
    if (inFlight) return inFlight;
    const promise = (async () => {
      try {
        const bytes = await (this.prefetched.get(id) ?? this.source(id));
        const buffer = await ctx.decodeAudioData(bytes);
        if (this.destroyed) return null;
        this.buffers.set(id, buffer);
        return buffer;
      } catch (error) {
        if (!this.destroyed) this.error(error);
        return null;
      }
    })();
    this.loading.set(id, promise);
    try {
      return await promise;
    } finally {
      this.loading.delete(id);
      this.prefetched.delete(id);
    }
  }

  private ready(): boolean {
    return (
      !this.destroyed &&
      !this.needsGesture &&
      !document.hidden &&
      this.ctx?.state === "running"
    );
  }

  private error(error: unknown) {
    try {
      this.onError(error);
    } catch {
      /* Never let reporting break playback. */
    }
  }

  private ramp(param: AudioParam, value: number, seconds = 0.04) {
    const now = this.ctx!.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }
    param.linearRampToValueAtTime(value, now + seconds);
  }

  private setDuck(factor: number) {
    this.duck = factor;
    if (this.musicBus && this.ctx?.state !== "closed")
      this.ramp(
        this.musicBus.gain,
        this.levels.music * factor,
        factor < 1 ? 0.05 : 0.22
      );
  }

  setVolume(bus: Bus, value: number): boolean {
    if (!(bus in this.levels)) return false;
    this.levels[bus] = clamp(value, 0, 1);
    if (!this.ctx || this.ctx.state === "closed") return true;
    const gain =
      bus === "master"
        ? this.muted
          ? 0
          : this.levels.master
        : this.levels[bus] * (bus === "music" ? this.duck : 1);
    const node =
      bus === "master"
        ? this.masterBus
        : bus === "music"
          ? this.musicBus
          : this.sfxBus;
    if (node) this.ramp(node.gain, gain);
    return true;
  }

  mute(value = true): boolean {
    this.muted = Boolean(value);
    try {
      localStorage.setItem(this.storageKey, String(this.muted));
    } catch {
      /* The setting still holds for this page. */
    }
    this.setVolume("master", this.levels.master);
    return this.muted;
  }

  private node(
    buffer: AudioBuffer,
    bus: GainNode,
    { gain = 1, rate = 1, pan = 0, loop = false }: PlayOptions = {}
  ): Voice {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    const volume = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    if (loop) {
      source.loopStart = 0;
      source.loopEnd = buffer.duration;
    }
    source.playbackRate.value = clamp(rate, 0.5, 2);
    volume.gain.value = clamp(gain, 0, 1);
    source.connect(volume);
    const panner = ctx.createStereoPanner?.();
    if (panner) {
      panner.pan.value = clamp(pan, -1, 1);
      volume.connect(panner);
      panner.connect(bus);
    } else volume.connect(bus);
    return { source, volume, panner };
  }

  private release(voice: Voice | null | undefined, fade = 0.025) {
    if (!voice || voice.stopped) return;
    voice.stopped = true;
    this.voices.delete(voice);
    if (this.celebration === voice) {
      this.celebration = null;
      this.setDuck(1);
    }
    try {
      this.ramp(voice.volume.gain, 0, fade);
      voice.source.stop(this.ctx!.currentTime + fade);
    } catch {
      this.disconnect(voice);
    }
  }

  private disconnect(voice: Voice) {
    voice.source.disconnect();
    voice.volume.disconnect();
    voice.panner?.disconnect();
  }

  play(id: AudioId, options: PlayOptions = {}): Promise<boolean> {
    if (MUSIC.has(id)) return Promise.resolve(false);
    return this.start(id, options);
  }

  private async start(
    id: AudioId,
    options: PlayOptions = {},
    celebrationToken: number | null = null
  ): Promise<boolean> {
    if (!this.ready() || this.muted) return false;
    const epoch = this.gameplayEpoch;
    const buffer = options.preloadedOnly
      ? this.buffers.get(id)
      : await this.buffer(id);
    if (
      !buffer ||
      !this.ready() ||
      this.muted ||
      epoch !== this.gameplayEpoch ||
      (options.guard && !options.guard()) ||
      (celebrationToken !== null && celebrationToken !== this.celebrationToken)
    )
      return false;
    try {
      while (this.voices.size >= this.maxVoices)
        this.release(this.voices.values().next().value);
      const voice = this.node(buffer, this.sfxBus!, options);
      this.voices.add(voice);
      voice.source.onended = () => {
        this.voices.delete(voice);
        if (this.celebration === voice) {
          this.celebration = null;
          this.setDuck(1);
        }
        this.disconnect(voice);
      };
      if (celebrationToken !== null) {
        this.celebration = voice;
        this.setDuck(0.5);
      }
      voice.source.start();
      return true;
    } catch (error) {
      this.error(error);
      return false;
    }
  }

  private async startLoop(slot: Slot, id: AudioId, gain = 1): Promise<boolean> {
    if (!this.ready()) return false;
    const pending = this.pendingLoops.get(slot);
    if (this.loops.get(slot)?.id === id) {
      // Going back to the playing track cancels a pending feature track.
      if (pending && pending.id !== id) {
        ++this.versions[slot];
        this.pendingLoops.delete(slot);
      }
      return true;
    }
    if (pending?.id === id) return pending.promise;
    const version = ++this.versions[slot];
    const epoch = this.epoch;
    const promise = (async () => {
      const buffer = await this.buffer(id);
      if (
        !buffer ||
        !this.ready() ||
        version !== this.versions[slot] ||
        epoch !== this.epoch
      )
        return false;
      let voice: Voice | undefined;
      try {
        this.release(this.loops.get(slot), 0.08);
        const started = this.node(
          buffer,
          slot === "music" ? this.musicBus! : this.sfxBus!,
          { loop: true, gain }
        );
        voice = started;
        started.id = id;
        started.volume.gain.value = 0;
        started.source.onended = () => {
          // An ended or failed voice never stands in for the active loop.
          if (this.loops.get(slot) === started) this.loops.delete(slot);
          this.disconnect(started);
        };
        this.loops.set(slot, started);
        started.source.start();
        this.ramp(started.volume.gain, gain, 0.08);
        return true;
      } catch (error) {
        if (voice) {
          if (this.loops.get(slot) === voice) this.loops.delete(slot);
          this.release(voice, 0);
          this.disconnect(voice);
        }
        this.error(error);
        return false;
      }
    })();
    this.pendingLoops.set(slot, { id, promise });
    try {
      return await promise;
    } finally {
      if (this.pendingLoops.get(slot)?.promise === promise)
        this.pendingLoops.delete(slot);
    }
  }

  private stopLoop(slot: Slot) {
    ++this.versions[slot];
    this.pendingLoops.delete(slot);
    this.release(this.loops.get(slot));
    this.loops.delete(slot);
  }

  startMusic(id: MusicId = "music-main-loop-v2"): Promise<boolean> {
    return MUSIC.has(id) ? this.startLoop("music", id) : Promise.resolve(false);
  }

  stopMusic() {
    this.stopLoop("music");
  }

  /** The spin's start cue; there is no longer a loop under the reels. */
  startSpin(): Promise<boolean> {
    if (!this.ready() || this.muted) return Promise.resolve(false);
    if (this.spinActive) return Promise.resolve(true);
    this.spinActive = true;
    const version = ++this.spinVersion;
    ++this.celebrationToken;
    this.release(this.celebration);
    return this.start("spin-start", {
      guard: () => this.spinActive && version === this.spinVersion,
    });
  }

  stopReel(index = 0): Promise<boolean> {
    const reel = Math.round(clamp(index, 0, 4));
    return this.play("reel-stop", {
      rate: 1 + reel * 0.035,
      pan: (reel - 2) * 0.15,
      preloadedOnly: true,
    });
  }

  stopSpin() {
    this.spinActive = false;
    ++this.spinVersion;
  }

  celebrate(kind: AudioCelebration): Promise<boolean> {
    const id = CELEBRATIONS[kind];
    if (!id) return Promise.resolve(false);
    this.stopSpin();
    const token = ++this.celebrationToken;
    this.release(this.celebration);
    return this.start(id, {}, token);
  }

  /** Stops every gameplay sound and drops any still loading; the context stays. */
  clearGameplaySounds() {
    ++this.gameplayEpoch;
    ++this.versions.music;
    ++this.celebrationToken;
    this.pendingLoops.delete("music");
    this.stopSpin();
    for (const voice of [...this.voices]) this.release(voice, 0);
  }

  pause() {
    this.needsGesture = true;
    ++this.epoch;
    this.clearGameplaySounds();
    if (this.ctx && this.ctx.state !== "closed")
      void this.ctx.suspend().catch((error: unknown) => this.error(error));
  }

  async destroy(): Promise<void> {
    if (this.destroyed) return;
    this.pause();
    this.stopMusic();
    this.destroyed = true;
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.buffers.clear();
    this.loading.clear();
    this.prefetched.clear();
    if (this.ctx && this.ctx.state !== "closed") {
      try {
        await this.ctx.close();
      } catch (error) {
        this.error(error);
      }
    }
  }
}
