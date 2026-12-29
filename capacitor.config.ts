const config = {
  appId: 'com.focusflow.ai',
  appName: 'FocusFlow AI',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#0B0E14',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0B0E14',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  // When using server-side Gemini AI endpoints (/api/ai/*) inside the APK,
  // set CAPACITOR_SERVER_URL to your deployed FocusFlow AI HTTPS URL before syncing.
  ...(process.env.CAPACITOR_SERVER_URL
    ? {
        server: {
          url: process.env.CAPACITOR_SERVER_URL,
          cleartext: false,
        },
      }
    : {}),
};

export default config;
