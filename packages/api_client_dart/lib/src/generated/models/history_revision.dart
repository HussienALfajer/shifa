// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_severity.dart';
import 'named_diagnosis.dart';

part 'history_revision.g.dart';

@JsonSerializable()
class HistoryRevision {
  const HistoryRevision({
    required this.agent,
    required this.anticoagulant,
    required this.at,
    required this.byName,
    required this.disease,
    required this.dose,
    required this.expectedDate,
    required this.flagged,
    required this.name,
    required this.reaction,
    required this.severity,
    required this.sinceYear,
    required this.text,
    required this.year,
  });

  factory HistoryRevision.fromJson(Map<String, Object?> json) =>
      _$HistoryRevisionFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? agent;
  @JsonKey(includeIfNull: true)
  final bool? anticoagulant;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final NamedDiagnosis? disease;
  @JsonKey(includeIfNull: true)
  final String? dose;
  @JsonKey(includeIfNull: true)
  final String? expectedDate;
  final bool flagged;
  @JsonKey(includeIfNull: true)
  final String? name;
  @JsonKey(includeIfNull: true)
  final String? reaction;
  @JsonKey(includeIfNull: true)
  final AllergySeverity? severity;
  @JsonKey(includeIfNull: true)
  final int? sinceYear;
  @JsonKey(includeIfNull: true)
  final String? text;
  @JsonKey(includeIfNull: true)
  final int? year;

  Map<String, Object?> toJson() => _$HistoryRevisionToJson(this);
}
