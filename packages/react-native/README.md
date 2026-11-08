# @voxera/sdk-react-native

Add a talking AI agent to a React Native app. The caller speaks, the agent
answers out loud, and either can interrupt the other.

Voxera runs the whole voice pipeline — WebRTC transport, streaming
speech-to-text, your language model, and text-to-speech — as one service. This
package is a typed bridge over the native iOS and Android SDKs, so media and
signalling run natively; it deliberately does **not** ship a second JavaScript
WebRTC stack.

```bash
npm install @voxera/sdk-react-native
```

Requires React `>=18.2.0` and React Native `>=0.76.0`.

## A voice screen

`useVoxera` owns the client, its subscriptions and the Android microphone
permission, and merges streamed chunks into one entry per reply.

```tsx
import { useVoxera } from "@voxera/sdk-react-native";

export function VoiceScreen() {
  const { start, leave, isActive, messages, speakingState } = useVoxera();

  const startCall = async () => {
    // Your backend mints a token for this call — see "Keys" below.
    const { token, sessionId } = await fetch("https://your-backend.example/voxera-token", {
      method: "POST",
    }).then((r) => r.json());

    await start({
      sessionToken: token,
      sessionId,
      serverUrl: "https://rtc.voxera-voice.com",
    });
  };

  return (
    <View>
      <Text>{speakingState === "ai" ? "Agent speaking" : "Listening"}</Text>
      <Button
        title={isActive ? "End call" : "Start call"}
        onPress={() => (isActive ? leave() : startCall())}
      />
      {messages.map((m) => (
        <Text key={m.id}>{m.content}</Text>
      ))}
    </View>
  );
}
```

The agent's prompt, voice and tools live on the published agent version, so
changing how it behaves does not mean shipping a new build.

## What the hook gives you

| | |
| --- | --- |
| `start` / `leave` | begin or end a call |
| `isActive`, `isBusy` | in a call (false again after a failed connect, so `start()` retries); a transition is in flight |
| `connectionState`, `conversationState`, `speakingState` | live status |
| `messages`, `transcript` | replies with chunks merged; live speech-to-text |
| `audioLevel`, `aiAudioLevel` | loudness, for a meter |
| `isMuted`, `toggleMute` | microphone control |
| `sendMessage` | send text into a voice conversation |
| `error`, `clearError` | last failure as a message for people, and a way to dismiss it |
| `errorCode` | its protocol code (`AUTHENTICATION_FAILED`, `MEDIA_ACCESS_DENIED`, …) — branch on this, not on `error` |
| `client` | the underlying client, for anything the hook does not wrap |

## Language

The agent answers in whatever language the caller speaks, and follows them if
they switch mid-call. Nothing to configure.

Pass `language` when you already know it — on mobile the device locale usually
is that answer:

```tsx
import { NativeModules, Platform } from "react-native";

const deviceLocale =
  Platform.OS === "ios"
    ? NativeModules.SettingsManager.settings.AppleLocale
    : NativeModules.I18nManager.localeIdentifier;

start({
  sessionToken: token,
  sessionId,
  serverUrl: "https://rtc.voxera-voice.com",
  language: deviceLocale.replace("_", "-"),   // "ar-EG", "fr-CA", … or "auto"
});
```

A tag makes speech-to-text more accurate and slightly faster, because it no
longer has to work the language out from the first moment of audio. `"auto"`
asks for detection explicitly, which is also how you override an agent that was
pinned to the wrong language.

## Keys

**On mobile, have your backend mint a session token for each call.** Your
backend holds a secret key (`vx_sk_*`) and exchanges it for a short-lived token
bound to one session; the app receives only that token.

```ts
// Your backend — never in the app
const res = await fetch("https://api.voxera-voice.com/api/v1/sessions/token", {
  method: "POST",
  headers: {
    authorization: `Bearer ${process.env.VOXERA_SECRET_KEY}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    agentId: "your-agent-id",   // optional if the key is restricted to one agent
    endUserId: user.id,         // optional
  }),
});
const { token, sessionId, expiresAt } = await res.json();
// Return token and sessionId to your signed-in app user.
```

```ts
// Your app
await start({ sessionToken: token, sessionId, serverUrl: "https://rtc.voxera-voice.com" });
```

Pass the `sessionId` that came back with the token: the token is bound to it,
and the server refuses it under any other session. The token lasts five
minutes by default (`ttlSeconds` in the request changes that, up to the
server's limit) and only has to be valid when the call starts, so mint one
right before each call rather than caching it. Your backend decides who gets a
token, which is what lets you rate-limit or bill per user.

Set exactly one of `sessionToken` or `appKey`; the client throws otherwise.

### Why not a publishable key

A publishable key (`vx_pk_*`) is protected by one thing: an allowlist of web
origins. That works in a browser, which sets the `Origin` header itself. A
native app has no origin — a key used from one either has an empty allowlist,
or an allowlist that any client satisfies by sending the matching header.
Either way, anyone who unpacks your APK or IPA can lift the key and spend your
tenant's voice minutes and concurrent-call slots.

`appKey` still works for prototypes and internal builds:

```ts
start({ appKey: "vx_pk_test_...", serverUrl: "https://rtc.voxera-voice.com", agentId: "your-agent-id" });
```

Never put a secret key (`vx_sk_*`) in an app. One presented by a client is
refused: once it has passed through a client it is no longer secret.

## Platform setup

The package contains native code, so it needs a native build. Requires iOS
15.0+ and Android `minSdk` 24+. The native SDKs are fetched for you:

- **iOS** — `VoxeraSDK` from CocoaPods trunk, via the package's podspec.
- **Android** — `com.github.voxera-voice:voxera-android` from JitPack. The
  package declares the JitPack repository itself; you do not add it.

### Expo

**Expo Go is not supported** — it cannot load native modules that are not
bundled into it. Use a [development build](https://docs.expo.dev/develop/development-builds/introduction/).

Add the config plugin to `app.json`. It writes the microphone permission to
`Info.plist` and the Android manifest. Camera is opt-in, so a voice-only app is
never asked by store review why it needs one — add `"camera": true` (or a
`cameraPermission` text) only if you call `toggleCamera`:

```json
{
  "expo": {
    "plugins": [
      [
        "@voxera/sdk-react-native/app.plugin",
        {
          "microphonePermission": "Talk to the assistant by voice.",
          "camera": true,
          "cameraPermission": "Show the assistant what you are looking at."
        }
      ]
    ]
  }
}
```

Then build:

```bash
npx expo prebuild
npx expo run:ios        # or: npx expo run:android
```

### Bare React Native

Autolinking picks the module up. On iOS, install the pods:

```bash
cd ios && pod install
```

Then declare microphone permission yourself:

- **iOS** — `NSMicrophoneUsageDescription` in `Info.plist`
- **Android** — `RECORD_AUDIO` in `AndroidManifest.xml`

For the camera, add `NSCameraUsageDescription` and `CAMERA` as well. The
library no longer declares `CAMERA` in its own manifest.

On Android the hook requests the permission at runtime unless you pass
`requestMicrophonePermission: false`.

## Links

- [Live demo](https://demo.voxera-voice.com) — talk to an agent in your browser
- [voxera-voice.com](https://voxera-voice.com) — pricing, SDKs, how it works
- [Dashboard](https://app.voxera-voice.com) — create an agent and a key

Also available for [Web](https://www.npmjs.com/package/@voxera/sdk-web),
[React](https://www.npmjs.com/package/@voxera/sdk-react), iOS and Android, with
Flutter coming. All share one wire protocol, so an agent configured once
behaves the same everywhere.

## Licence

MIT — see [LICENSE](LICENSE).
