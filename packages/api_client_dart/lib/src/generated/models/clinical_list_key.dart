// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ClinicalListKey {
  @JsonValue('diagnoses')
  diagnoses('diagnoses'),
  @JsonValue('allergens')
  allergens('allergens'),
  @JsonValue('phrases')
  phrases('phrases'),
  @JsonValue('vital_ranges')
  vitalRanges('vital_ranges'),
  @JsonValue('drugs')
  drugs('drugs'),
  @JsonValue('rx_templates')
  rxTemplates('rx_templates'),
  @JsonValue('report_wording')
  reportWording('report_wording'),
  @JsonValue('dental_diagnoses')
  dentalDiagnoses('dental_diagnoses'),
  @JsonValue('consent_texts')
  consentTexts('consent_texts');

  const ClinicalListKey(this.json);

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
