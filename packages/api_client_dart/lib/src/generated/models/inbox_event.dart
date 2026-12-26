// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum InboxEvent {
  @JsonValue('booked')
  booked('booked'),
  @JsonValue('moved')
  moved('moved'),
  @JsonValue('cancelled')
  cancelled('cancelled'),
  @JsonValue('reminder')
  reminder('reminder'),
  @JsonValue('reminder_soon')
  reminderSoon('reminder_soon'),
  @JsonValue('delay')
  delay('delay'),
  @JsonValue('delay_cleared')
  delayCleared('delay_cleared'),
  @JsonValue('follow_up')
  followUp('follow_up'),
  @JsonValue('installment')
  installment('installment'),
  @JsonValue('request_accepted')
  requestAccepted('request_accepted'),
  @JsonValue('request_declined')
  requestDeclined('request_declined'),
  @JsonValue('request_unanswered')
  requestUnanswered('request_unanswered'),
  @JsonValue('turn_near')
  turnNear('turn_near'),
  @JsonValue('turn_called')
  turnCalled('turn_called'),
  @JsonValue('turn_back')
  turnBack('turn_back'),
  @JsonValue('leave_now')
  leaveNow('leave_now'),
  @JsonValue('paper_ready')
  paperReady('paper_ready'),
  @JsonValue('access_changed')
  accessChanged('access_changed'),
  @JsonValue('chart_phone_changed')
  chartPhoneChanged('chart_phone_changed'),
  @JsonValue('new_device')
  newDevice('new_device'),
  @JsonValue('opening_asked')
  openingAsked('opening_asked'),
  @JsonValue('deletion_asked')
  deletionAsked('deletion_asked');

  const InboxEvent(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
