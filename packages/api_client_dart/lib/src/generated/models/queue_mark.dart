// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum QueueMark {
  @JsonValue('emergency')
  emergency('emergency'),
  @JsonValue('walk_in')
  walkIn('walk_in'),
  @JsonValue('late_arrival')
  lateArrival('late_arrival'),
  @JsonValue('over_capacity')
  overCapacity('over_capacity'),
  @JsonValue('passed_number')
  passedNumber('passed_number'),
  @JsonValue('manual_order')
  manualOrder('manual_order');

  const QueueMark(this.json);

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
