// Resolve from the host app first so `file:`/workspace links work during local
// SDK development (Node otherwise resolves from this package's real path).
const configPluginsPath = require.resolve("@expo/config-plugins", {
  paths: [process.cwd(), __dirname],
});
const { withAndroidManifest, withInfoPlist } = require(configPluginsPath);

const ANDROID_PERMISSIONS = [
  "android.permission.INTERNET",
  "android.permission.MODIFY_AUDIO_SETTINGS",
  "android.permission.RECORD_AUDIO",
];

/**
 * Camera is opt-in: a voice-only app that declares it gets asked by store
 * review why it needs one. `camera: true`, or a `cameraPermission` text, turns
 * it on.
 */
module.exports = function withVoxera(config, props = {}) {
  const camera = props.camera === true || Boolean(props.cameraPermission);

  config = withInfoPlist(config, (iosConfig) => {
    iosConfig.modResults.NSMicrophoneUsageDescription =
      props.microphonePermission ||
      iosConfig.modResults.NSMicrophoneUsageDescription ||
      "Allow this app to use the microphone for Voxera conversations.";
    if (camera) {
      iosConfig.modResults.NSCameraUsageDescription =
        props.cameraPermission ||
        iosConfig.modResults.NSCameraUsageDescription ||
        "Allow this app to use the camera for Voxera video.";
    }
    return iosConfig;
  });

  return withAndroidManifest(config, (androidConfig) => {
    const manifest = androidConfig.modResults.manifest;
    const permissions = manifest["uses-permission"] || [];
    const existing = new Set(
      permissions.map((permission) => permission.$?.["android:name"]),
    );
    const wanted = camera
      ? [...ANDROID_PERMISSIONS, "android.permission.CAMERA"]
      : ANDROID_PERMISSIONS;
    for (const permission of wanted) {
      if (!existing.has(permission)) {
        permissions.push({ $: { "android:name": permission } });
      }
    }
    manifest["uses-permission"] = permissions;
    return androidConfig;
  });
};
