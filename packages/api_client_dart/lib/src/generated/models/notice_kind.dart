// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum NoticeKind {
  @JsonValue('cancel_request')
  cancelRequest('cancel_request'),
  @JsonValue('unclear_reply')
  unclearReply('unclear_reply'),
  @JsonValue('late_reply')
  lateReply('late_reply'),
  @JsonValue('tasks_due')
  tasksDue('tasks_due'),
  @JsonValue('whatsapp_paused')
  whatsappPaused('whatsapp_paused'),
  @JsonValue('whatsapp_unlinked')
  whatsappUnlinked('whatsapp_unlinked'),
  @JsonValue('whatsapp_unseen')
  whatsappUnseen('whatsapp_unseen'),
  @JsonValue('online_booking')
  onlineBooking('online_booking'),
  @JsonValue('booking_request')
  bookingRequest('booking_request'),
  @JsonValue('online_move')
  onlineMove('online_move'),
  @JsonValue('online_cancel')
  onlineCancel('online_cancel'),
  @JsonValue('verification_decided')
  verificationDecided('verification_decided'),
  @JsonValue('licence_ending')
  licenceEnding('licence_ending');

  const NoticeKind(this.json);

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
