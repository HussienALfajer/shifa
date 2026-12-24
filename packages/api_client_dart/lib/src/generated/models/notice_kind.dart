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
  whatsappUnseen('whatsapp_unseen');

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
