// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum MyPaperKind {
  @JsonValue('prescription')
  prescription('prescription'),
  @JsonValue('sick_leave')
  sickLeave('sick_leave'),
  @JsonValue('report')
  report('report'),
  @JsonValue('referral')
  referral('referral'),
  @JsonValue('summary')
  summary('summary'),
  @JsonValue('attachment')
  attachment('attachment'),
  @JsonValue('teeth')
  teeth('teeth'),
  @JsonValue('plan')
  plan('plan'),
  @JsonValue('consent')
  consent('consent');

  const MyPaperKind(this.json);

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
