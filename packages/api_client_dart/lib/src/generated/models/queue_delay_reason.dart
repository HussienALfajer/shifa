// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum QueueDelayReason {
  @JsonValue('late_start')
  lateStart('late_start'),
  @JsonValue('emergency_case')
  emergencyCase('emergency_case'),
  @JsonValue('long_procedure')
  longProcedure('long_procedure'),
  @JsonValue('other')
  other('other');

  const QueueDelayReason(this.json);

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
