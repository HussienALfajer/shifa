// Public surface of the queue module: other code imports from here, never from its files.
export { arriveBySelf, type SelfArrival } from './arrivals.ts';
export { type DayFigures, QueueFigures } from './figures.ts';
export {
  leaveAtOf,
  type MovedQueue,
  movedQueue,
  myTurn,
  queueOf,
  type TurnNow,
  turnDay,
  whereTo,
} from './my-turn.ts';
export { numbersInRoom } from './now-number.ts';
export { QueueModule } from './queue.module.ts';
export {
  type AlertChoice,
  alertRows,
  alertsOf,
  keepAlerts,
  leaveTold,
  leaveWatchers,
  nearTold,
  saveAlerts,
} from './turn-alerts.ts';
