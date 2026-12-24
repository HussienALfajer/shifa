// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_record_state.dart';
import 'report_prefill_allergy.dart';
import 'report_prefill_section.dart';

part 'report_prefill.g.dart';

@JsonSerializable()
class ReportPrefill {
  const ReportPrefill({
    required this.allergies,
    required this.allergiesText,
    required this.allergyState,
    required this.diagnoses,
    required this.diagnosesText,
    required this.medications,
    required this.medicationsText,
    required this.sections,
  });

  factory ReportPrefill.fromJson(Map<String, Object?> json) =>
      _$ReportPrefillFromJson(json);

  final List<ReportPrefillAllergy> allergies;
  final String allergiesText;
  final AllergyRecordState allergyState;
  final List<String> diagnoses;
  final String diagnosesText;
  final List<String> medications;
  final String medicationsText;
  final List<ReportPrefillSection> sections;

  Map<String, Object?> toJson() => _$ReportPrefillToJson(this);
}
