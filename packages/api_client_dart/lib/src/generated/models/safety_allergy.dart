// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_severity.dart';

part 'safety_allergy.g.dart';

@JsonSerializable()
class SafetyAllergy {
  const SafetyAllergy({
    required this.agent,
    required this.historyItemId,
    required this.reaction,
    required this.revision,
    required this.severity,
  });

  factory SafetyAllergy.fromJson(Map<String, Object?> json) =>
      _$SafetyAllergyFromJson(json);

  final String agent;
  final String historyItemId;
  @JsonKey(includeIfNull: true)
  final String? reaction;
  final int revision;
  @JsonKey(includeIfNull: true)
  final AllergySeverity? severity;

  Map<String, Object?> toJson() => _$SafetyAllergyToJson(this);
}
