// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ExceptionReasonKey {
  @JsonValue('travel')
  travel('travel'),
  @JsonValue('sick')
  sick('sick'),
  @JsonValue('personal')
  personal('personal'),
  @JsonValue('conference')
  conference('conference'),
  @JsonValue('holiday')
  holiday('holiday'),
  @JsonValue('power')
  power('power'),
  @JsonValue('maintenance')
  maintenance('maintenance'),
  @JsonValue('other')
  other('other');

  const ExceptionReasonKey(this.json);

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
