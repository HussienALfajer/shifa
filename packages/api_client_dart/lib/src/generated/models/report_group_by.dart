// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ReportGroupBy {
  @JsonValue('doctor')
  doctor('doctor'),
  @JsonValue('branch')
  branch('branch'),
  @JsonValue('service')
  service('service'),
  @JsonValue('category')
  category('category'),
  @JsonValue('source')
  source('source'),
  @JsonValue('day')
  day('day'),
  @JsonValue('month')
  month('month');

  const ReportGroupBy(this.json);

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
