# Changelog

## 0.4.3 — unreleased

- **`connect()` called while connecting waits for that attempt.** It used to
  resolve at once, so the caller carried on as if connected and its next
  command threw "not connected". Both callers now settle together.
- **`disconnect()` during a connect ends that attempt at once**, rejecting it
  with `CONNECTION_FAILED` instead of leaving it to time out. A late failure
  from the abandoned attempt can no longer tear down the socket of a newer
  one — the connect, disconnect, connect sequence React StrictMode runs.
- **No more stuck `reconnecting`.** A disconnect socket.io never recovers
  from — the server closing the session, or any drop with
  `autoReconnect: false` — now ends as `disconnected` (media released,
  conversation ended) instead of reporting `reconnecting` forever.
- Message ids fall back to a non-crypto id where `crypto.randomUUID` is
  missing (plain-HTTP pages other than localhost), as session ids already did.

- README: the session-token example now sends JSON with `content-type`, uses
  the endpoint's real fields (`agentId`, `endUserId`; `userId` was refused),
  and passes the returned `sessionId`, which the token is bound to.

## 0.4.2 — 2026-10-12

- **Camera and screen sharing.** `startVideo({ source: "camera" | "screen" })`,
  `stopVideo()` and `switchVideoSource()`. The agent sees the latest frames
  each time the caller finishes speaking — not a live feed. `videoChanged`
  reports the status and, when the server refuses, the reason; `localVideo`
  hands you the stream for a self-view. Video is off unless the agent, the
  plan and the agent's model all allow it.
- Sharing stops on its own when the user ends it from the browser's own
  controls, on disconnect, and on `disconnect()`.

## 0.4.1 — 2026-10-03

- **MIT licensed.** The SDKs were under a commercial license that required a
  signed agreement; they are now MIT. The Voxera service itself is unchanged.
- Source and issues moved to the public
  [voxera-sdks](https://github.com/voxera-voice/voxera-sdks) repository, and the
  contact address is now voicevoxera@gmail.com.
- README lists the SDKs that are actually available.

## 0.4.0 — 2026-09-29

- **Auto-reconnect works.** The rebuild ran on the manager's `reconnect`, which
  fires before the socket itself is connected, so every reconnect failed with
  "socket is not connected". It now runs on the socket's `connect`. Closing the
  old producers no longer stops the microphone (`stopTracks: false`), an ended
  track is re-acquired, and mute and silence are restored on the new
  participant.
- **A refused session fails at once, with its reason.** A bad key, disallowed
  origin or unsupported protocol version used to wait out the full ack timeout
  (30 s) and surface as `CONNECTION_FAILED: operation has timed out`. `connect()`
  now rejects as soon as the server refuses — through the command's failure ack,
  or its `server-error` on servers that do not ack failures — and reports the
  server's code (`AUTHENTICATION_FAILED`, `CAPACITY_LIMIT`, …) once.
- Behaviour changes to error codes: ack timeouts are `TIMEOUT` (was
  `CONNECTION_FAILED`), and microphone denial is `MEDIA_ACCESS_DENIED` (was the
  DOMException's numeric `code`, usually `0`). Only string codes are reported.
- A failed `connect()` ends in `error`; it no longer flips to `reconnecting`.
- `conversationStatus` now reaches `active` and `ended`: the voice server sends
  `conversation-started` / `conversation-ended` from this release's deploy.

## 0.3.0 — 2026-09-23

- Adopt protocol 0.3.0 types and ship validated voice client behavior with 31 behavioral tests.

## 0.2.0 — unreleased

- Subscribe to the canonical `toolTriggered` server event, via the alias list
  added in `@voxera/protocol` 0.2.0. The dependency range moves to `^0.2.0`:
  0.1.x does not export the constant the client reads.
- `language` on the client config, so a caller's known locale can be passed
  instead of detected.

## 0.1.0

First public release.

- `VoxeraClient` over socket.io signalling and mediasoup/WebRTC transport.
- Session-token and publishable-key authorization.
- Events for state, messages, transcripts, audio levels, tool calls, and
  local/remote media.
- Mute and silence (listen-only) modes.
- Managed remote-audio playback with `autoplayBlocked` / `resumeRemoteAudio()`
  recovery for browsers that refuse autoplay.
