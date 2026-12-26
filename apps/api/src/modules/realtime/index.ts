// Public surface of the realtime module (slice A-05-05): other code imports from here.

export { addAppNews } from './app-news.ts';
export type { RealtimeConfig } from './config.ts';
export { MemberConnections } from './member-connections.ts';
export { CentrifugoPublisher, discardPublisher, type Publisher } from './publisher.ts';
export { RealtimeModule, type RealtimeOptions } from './realtime.module.ts';
export { type RelayOptions, RelayService, type RelayStats } from './relay.service.ts';
export { ScreenChannels } from './screen-channels.ts';
export {
  attachmentSignal,
  memberChannel,
  memberSignal,
  prescriptionSignal,
  queueChannel,
  screenChannel,
  screenSignal,
  signal,
  visitChannel,
  visitSignal,
} from './signal.ts';
export { dropTurnBack, hasFollowers, TurnChannels, turnMoved, turnNews } from './turn-channels.ts';
export {
  type OpenRecords,
  VISIT_CHANNELS_PORT,
  type VisitChannelsPort,
} from './visit-channels-port.ts';
