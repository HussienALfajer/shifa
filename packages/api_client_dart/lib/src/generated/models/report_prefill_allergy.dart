// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_prefill_allergy.g.dart';

@JsonSerializable()
class ReportPrefillAllergy {
  const ReportPrefillAllergy({
    required this.agent,
    required this.historyItemId,
    required this.revision,
    required this.text,
  });

  factory ReportPrefillAllergy.fromJson(Map<String, Object?> json) =>
      _$ReportPrefillAllergyFromJson(json);

  final String agent;
  final String historyItemId;
  final int revision;
  final String text;

  Map<String, Object?> toJson() => _$ReportPrefillAllergyToJson(this);
}
