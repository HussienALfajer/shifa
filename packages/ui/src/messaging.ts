// The messaging components of A-09 (slice A-09-05), part of the public API: index.ts exports all of
// this file, so apps import from '@shifa/ui' as for every other component.
export { MessageBubble, type MessageBubbleProps } from './message-bubble/message-bubble.tsx';
export {
  MessageState,
  type MessageStateKind,
  type MessageStateProps,
} from './message-state/message-state.tsx';
export {
  type MessageTask,
  MessageTaskRow,
  type MessageTaskRowProps,
  type MessageTaskState,
} from './message-task-row/message-task-row.tsx';
export {
  NoticeBell,
  type NoticeBellProps,
  NoticeItem,
  type NoticeItemProps,
  type NoticeTone,
} from './notice/notice.tsx';
