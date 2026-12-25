import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/push.dart';

/// Which notification it is: which news of what, in ids alone. Android gives
/// back only a notification's tag, so everything that must be known of one
/// that is shown stands in it.
@immutable
class NoticeTag {
  /// Of the news [event].
  const new({required this.event, this.appointmentId, this.messageId});

  /// Of the notice about [push].
  new of(Push push)
    : event = push.event,
      appointmentId = push.appointmentId,
      messageId = push.messageId;

  /// What [toString] wrote; null of one the system drew, or another app's.
  static NoticeTag? tryParse(String? text) {
    final parts = text?.split('|');
    if (parts == null || parts.length != 3) return null;
    final [event, appointment, message] = parts;
    return NoticeTag(
      event: event,
      appointmentId: appointment.isEmpty ? null : appointment,
      messageId: message.isEmpty ? null : message,
    );
  }

  /// Which news.
  final String event;

  /// The appointment it is about.
  final String? appointmentId;

  /// The line in the inbox.
  final String? messageId;

  /// The number Android knows its buttons by: two notices with one number
  /// would share them, and «إلغاء» of one would cancel the other. The same at
  /// every start, never 0 (what the system draws) or 1 (what counts down),
  /// and small enough for the plugin to number the buttons after it.
  int get id {
    var hash = 0x811c9dc5;
    for (final unit in '$this'.codeUnits) {
      hash = ((hash ^ unit) * 0x01000193) & 0xffffffff;
    }
    return 2 + hash % ((1 << 27) - 2);
  }

  @override
  bool operator ==(Object other) =>
      other is NoticeTag && other.toString() == toString();

  @override
  int get hashCode => toString().hashCode;

  @override
  String toString() => '$event|${appointmentId ?? ''}|${messageId ?? ''}';
}
