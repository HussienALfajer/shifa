// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum DocumentKind {
  @JsonValue('prescription')
  prescription('prescription'),
  @JsonValue('sick_leave')
  sickLeave('sick_leave'),
  @JsonValue('medical_report')
  medicalReport('medical_report'),
  @JsonValue('referral')
  referral('referral'),
  @JsonValue('dental_chart')
  dentalChart('dental_chart'),
  @JsonValue('dental_offer')
  dentalOffer('dental_offer'),
  @JsonValue('dental_consent')
  dentalConsent('dental_consent');

  const DocumentKind(this.json);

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
