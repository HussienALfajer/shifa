// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum MyTurnState {
  @JsonValue('before_arrival')
  beforeArrival('before_arrival'),
  @JsonValue('waiting')
  waiting('waiting'),
  @JsonValue('called')
  called('called'),
  @JsonValue('in_room')
  inRoom('in_room'),
  @JsonValue('done')
  done('done'),
  @JsonValue('passed')
  passed('passed'),
  @JsonValue('stopped')
  stopped('stopped'),
  @JsonValue('day_off')
  dayOff('day_off'),
  @JsonValue('cancelled')
  cancelled('cancelled');

  const MyTurnState(this.json);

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
