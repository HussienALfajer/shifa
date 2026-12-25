// The shell's realtime client (slice A-05-05): the provider and the hooks staff screens use.
export { listenToBus, usePageRealtime } from './bus.ts';
export {
  QUEUE_KEY,
  type RefetchOptions,
  useQueueSignals,
  useRealtimeLive,
  useRefetchOnSignal,
} from './hooks.ts';
export {
  type RealtimeClientFactory,
  type RealtimeClientLike,
  type RealtimeEvent,
  RealtimeProvider,
  socketUrl,
  useShellRealtimeToken,
} from './provider.tsx';
