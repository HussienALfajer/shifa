// Centrifugo as the API reaches it (config keys REALTIME_*, slice A-05-05) and its injection token.

export interface RealtimeConfig {
  /** Centrifugo's HTTP API base URL (internal). */
  apiUrl: string;
  apiKey: string;
  /** HMAC secret of connection tokens, shared with Centrifugo (≥ 32 bytes). */
  tokenSecret: string;
  /** WebSocket path on the web apps' origin, e.g. `/connection/websocket`. */
  wsPath: string;
}

/** `RealtimeConfig | null` (null: no Centrifugo configured). */
export const REALTIME_CONFIG = Symbol('REALTIME_CONFIG');
