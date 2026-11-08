import { afterEach, vi } from "vitest";

/**
 * jsdom implements neither MediaStream nor navigator.mediaDevices, so the parts
 * of the browser the client actually uses are stubbed here. The stubs behave
 * like the real objects for track add/remove/stop, which is what the cleanup
 * assertions depend on.
 */
export class FakeMediaStreamTrack {
  enabled = true;
  readyState: "live" | "ended" = "live";
  private readonly listeners = new Map<string, Set<() => void>>();
  constructor(public readonly kind: string = "audio") {}
  stop(): void {
    this.readyState = "ended";
  }
  addEventListener(event: string, listener: () => void): void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(listener);
    this.listeners.set(event, set);
  }
  /** The browser ending the track itself, e.g. its "Stop sharing" button. */
  endFromBrowser(): void {
    this.readyState = "ended";
    for (const listener of this.listeners.get("ended") ?? []) listener();
  }
}

class FakeMediaStream {
  private tracks: FakeMediaStreamTrack[] = [];
  constructor(tracks: FakeMediaStreamTrack[] = []) {
    this.tracks = [...tracks];
  }
  getTracks(): FakeMediaStreamTrack[] {
    return [...this.tracks];
  }
  getAudioTracks(): FakeMediaStreamTrack[] {
    return this.tracks.filter((track) => track.kind === "audio");
  }
  getVideoTracks(): FakeMediaStreamTrack[] {
    return this.tracks.filter((track) => track.kind === "video");
  }
  addTrack(track: FakeMediaStreamTrack): void {
    if (!this.tracks.includes(track)) this.tracks.push(track);
  }
  removeTrack(track: FakeMediaStreamTrack): void {
    this.tracks = this.tracks.filter((candidate) => candidate !== track);
  }
}

vi.stubGlobal("MediaStream", FakeMediaStream);

export const getUserMedia = vi.fn(
  async () => new FakeMediaStream([new FakeMediaStreamTrack("audio")]),
);

export const getDisplayMedia = vi.fn(
  async () => new FakeMediaStream([new FakeMediaStreamTrack("video")]),
);

Object.defineProperty(globalThis.navigator, "mediaDevices", {
  configurable: true,
  value: { getUserMedia, getDisplayMedia },
});

// HTMLMediaElement.play is not implemented in jsdom.
Object.defineProperty(globalThis.HTMLMediaElement.prototype, "play", {
  configurable: true,
  writable: true,
  value: vi.fn(async () => undefined),
});

afterEach(() => {
  getDisplayMedia.mockReset();
  getDisplayMedia.mockImplementation(
    async () => new FakeMediaStream([new FakeMediaStreamTrack("video")]),
  );
  getUserMedia.mockReset();
  getUserMedia.mockImplementation(
    async () => new FakeMediaStream([new FakeMediaStreamTrack("audio")]),
  );
});
