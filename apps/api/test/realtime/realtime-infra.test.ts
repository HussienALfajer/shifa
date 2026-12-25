// Slice A-05-05 step 1: the tests' Centrifugo is the one of infra/realtime/compose.yml (same image
// and digest), and its config keeps the queue namespace server-side only: history for recovery
// (100 signals, 10 min, forced), no client subscribe, publish, history or presence, no presence at
// all, WebSocket only.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONFIG_PATH, REALTIME_IMAGE } from './centrifugo.ts';

const compose = readFileSync(
  new URL('../../../../infra/realtime/compose.yml', import.meta.url),
  'utf8',
);
const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) as {
  client: Record<string, unknown>;
  sse: { enabled: boolean };
  http_stream: { enabled: boolean };
  channel: { namespaces: Record<string, unknown>[] };
};

describe('the realtime infrastructure', () => {
  it('pins one Centrifugo image by digest for compose and tests', () => {
    expect(REALTIME_IMAGE).toMatch(/^centrifugo\/centrifugo:v6\.[0-9.]+@sha256:[0-9a-f]{64}$/);
    expect(compose).toContain(`image: ${REALTIME_IMAGE}`);
    expect(compose).toMatch(/image: valkey\/valkey:[0-9.]+-alpine@sha256:[0-9a-f]{64}/);
    expect(compose).toContain('127.0.0.1:8010:8000');
  });

  it('keeps secrets out of the config and the queue namespace server-side only', () => {
    const text = JSON.stringify(config);
    expect(text).not.toMatch(/hmac_secret_key|"key"/);
    expect(config.sse.enabled).toBe(false);
    expect(config.http_stream.enabled).toBe(false);
    expect(config.channel.namespaces).toEqual([
      expect.objectContaining({
        name: 'queue',
        history_size: 100,
        history_ttl: '10m',
        force_recovery: true,
        presence: false,
        allow_subscribe_for_client: false,
        allow_publish_for_client: false,
        allow_history_for_client: false,
        allow_presence_for_client: false,
      }),
      // A-07-02: an open visit's channel, server-side only as well.
      expect.objectContaining({
        name: 'clinical',
        history_size: 100,
        history_ttl: '10m',
        force_recovery: true,
        presence: false,
        allow_subscribe_for_client: false,
        allow_publish_for_client: false,
        allow_history_for_client: false,
        allow_presence_for_client: false,
      }),
      // A-09-02: a member's own channel, server-side only as well.
      expect.objectContaining({
        name: 'member',
        history_size: 100,
        history_ttl: '10m',
        force_recovery: true,
        presence: false,
        allow_subscribe_for_client: false,
        allow_publish_for_client: false,
        allow_history_for_client: false,
        allow_presence_for_client: false,
      }),
      // A-05-06: a screen's own channel, server-side only as well; a short history (a TV that
      // missed more refetches its state).
      expect.objectContaining({
        name: 'screen',
        history_size: 20,
        history_ttl: '2m',
        force_recovery: true,
        presence: false,
        allow_subscribe_for_client: false,
        allow_publish_for_client: false,
        allow_history_for_client: false,
        allow_presence_for_client: false,
      }),
      // A-11b-04: the turns of a queue, for the patients' app; a signal holds nothing, so an app
      // that missed more reads its turn again.
      expect.objectContaining({
        name: 'turn',
        history_size: 5,
        history_ttl: '2m',
        force_recovery: true,
        presence: false,
        join_leave: false,
        allow_subscribe_for_client: false,
        allow_subscribe_for_anonymous: false,
        allow_publish_for_client: false,
        allow_history_for_client: false,
        allow_presence_for_client: false,
      }),
    ]);
  });
});
