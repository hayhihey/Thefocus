import type { InboxSourceApp } from '../types';

export interface AndroidShareIntentPayload {
  action: 'android.intent.action.SEND';
  mimeType: string;
  packageName: string;
  sourceApp: InboxSourceApp;
  text: string;
  subject?: string;
  url?: string;
  timestampIso: string;
}

export interface NotificationListenerPayload {
  packageName: string;
  appLabel: InboxSourceApp;
  title: string;
  body: string;
  postedAtIso: string;
}

export interface ExternalCalendarEvent {
  id: string;
  title: string;
  startMinutes: number;
  endMinutes: number;
  calendarName: string;
}

export interface FocusFlowNativeBridgeContract {
  platform: 'web' | 'android-webview' | 'capacitor';
  receiveAndroidShareIntent: (payload: AndroidShareIntentPayload) => void;
  receiveNotificationEvent: (payload: NotificationListenerPayload) => void;
  syncExternalCalendarEvents: (events: ExternalCalendarEvent[]) => void;
}

type BridgeListeners = {
  onShareIntent?: (payload: AndroidShareIntentPayload) => void;
  onNotification?: (payload: NotificationListenerPayload) => void;
  onCalendarSync?: (events: ExternalCalendarEvent[]) => void;
};

declare global {
  interface Window {
    FocusFlowNativeBridge?: FocusFlowNativeBridgeContract;
    Capacitor?: { isNativePlatform?: () => boolean };
    AndroidInterface?: { postMessage?: (msg: string) => void };
  }
}

export function detectBridgePlatform(): 'web' | 'android-webview' | 'capacitor' {
  if (typeof window === 'undefined') return 'web';
  if (window.Capacitor?.isNativePlatform?.()) return 'capacitor';
  if (window.AndroidInterface) return 'android-webview';
  return 'web';
}

export function mountNativeBridge(listeners: BridgeListeners): () => void {
  if (typeof window === 'undefined') return () => {};

  const bridge: FocusFlowNativeBridgeContract = {
    platform: detectBridgePlatform(),
    receiveAndroidShareIntent(payload) {
      listeners.onShareIntent?.(payload);
    },
    receiveNotificationEvent(payload) {
      listeners.onNotification?.(payload);
    },
    syncExternalCalendarEvents(events) {
      listeners.onCalendarSync?.(events);
    },
  };

  window.FocusFlowNativeBridge = bridge;

  return () => {
    if (window.FocusFlowNativeBridge === bridge) {
      delete window.FocusFlowNativeBridge;
    }
  };
}

export const ANDROID_BRIDGE_KOTLIN_SNIPPET = `// Android WebView / Capacitor Bridge — NotificationListenerService & Share Intent
class FocusFlowNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val extras = sbn.notification.extras
    val payload = JSONObject().apply {
      put("packageName", sbn.packageName)
      put("appLabel", mapPackageToApp(sbn.packageName))
      put("title", extras.getString(Notification.EXTRA_TITLE) ?: "")
      put("body", extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: "")
      put("postedAtIso", Instant.now().toString())
    }
    webView.post {
      webView.evaluateJavascript(
        "window.FocusFlowNativeBridge?.receiveNotificationEvent(\${payload})",
        null
      )
    }
  }
}`;
