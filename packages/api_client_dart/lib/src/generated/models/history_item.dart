// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_severity.dart';
import 'clinical_action.dart';
import 'history_confirmation.dart';
import 'history_ending.dart';
import 'history_origin.dart';
import 'history_source.dart';
import 'history_type.dart';
import 'named_diagnosis.dart';

part 'history_item.g.dart';

@JsonSerializable()
class HistoryItem {
  const HistoryItem({
    required this.agent,
    required this.allowed,
    required this.alsoFrom,
    required this.anticoagulant,
    required this.confirmed,
    required this.disease,
    required this.dose,
    required this.ended,
    required this.expectedDate,
    required this.flagged,
    required this.id,
    required this.name,
    required this.reaction,
    required this.recordedAt,
    required this.recordedByName,
    required this.revisions,
    required this.severity,
    required this.sinceYear,
    required this.source,
    required this.text,
    required this.type,
    required this.version,
    required this.year,
  });

  factory HistoryItem.fromJson(Map<String, Object?> json) =>
      _$HistoryItemFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? agent;
  final List<ClinicalAction> allowed;
  final List<HistoryOrigin> alsoFrom;
  @JsonKey(includeIfNull: true)
  final bool? anticoagulant;
  @JsonKey(includeIfNull: true)
  final HistoryConfirmation? confirmed;
  @JsonKey(includeIfNull: true)
  final NamedDiagnosis? disease;
  @JsonKey(includeIfNull: true)
  final String? dose;
  @JsonKey(includeIfNull: true)
  final HistoryEnding? ended;
  @JsonKey(includeIfNull: true)
  final String? expectedDate;
  final bool flagged;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? name;
  @JsonKey(includeIfNull: true)
  final String? reaction;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final int revisions;
  @JsonKey(includeIfNull: true)
  final AllergySeverity? severity;
  @JsonKey(includeIfNull: true)
  final int? sinceYear;
  final HistorySource source;
  @JsonKey(includeIfNull: true)
  final String? text;
  final HistoryType type;
  final int version;
  @JsonKey(includeIfNull: true)
  final int? year;

  Map<String, Object?> toJson() => _$HistoryItemToJson(this);
}
