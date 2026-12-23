// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum TrendVital {
  @JsonValue('systolic')
  systolic('systolic'),
  @JsonValue('diastolic')
  diastolic('diastolic'),
  @JsonValue('pulse')
  pulse('pulse'),
  @JsonValue('temperature')
  temperature('temperature'),
  @JsonValue('spo2')
  spo2('spo2'),
  @JsonValue('weight')
  weight('weight'),
  @JsonValue('height')
  height('height'),
  @JsonValue('bmi')
  bmi('bmi');

  const TrendVital(this.json);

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
