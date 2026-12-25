// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum TaskReasonKey {
  @JsonValue('no_opt_in')
  noOptIn('no_opt_in'),
  @JsonValue('opted_out')
  optedOut('opted_out'),
  @JsonValue('failed')
  failed('failed'),
  @JsonValue('maybe_sent')
  maybeSent('maybe_sent'),
  @JsonValue('whatsapp_stopped')
  whatsappStopped('whatsapp_stopped'),
  @JsonValue('too_late')
  tooLate('too_late'),
  @JsonValue('no_reply')
  noReply('no_reply');

  const TaskReasonKey(this.json);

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
