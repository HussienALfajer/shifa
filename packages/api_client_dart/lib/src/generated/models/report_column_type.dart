// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ReportColumnType {
  @JsonValue('text')
  text('text'),
  @JsonValue('code')
  code('code'),
  @JsonValue('money')
  money('money'),
  @JsonValue('count')
  count('count'),
  @JsonValue('percent')
  percent('percent'),
  @JsonValue('date')
  date('date');

  const ReportColumnType(this.json);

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
