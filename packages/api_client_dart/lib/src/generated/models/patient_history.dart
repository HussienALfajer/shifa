// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_action.dart';
import 'history_item.dart';
import 'history_reviewed.dart';
import 'no_known_allergy.dart';
import 'patient_says.dart';

part 'patient_history.g.dart';

@JsonSerializable()
class PatientHistory {
  const PatientHistory({
    required this.allowed,
    required this.items,
    required this.noKnownAllergy,
    required this.patientId,
    required this.patientSays,
    required this.reviewed,
  });

  factory PatientHistory.fromJson(Map<String, Object?> json) =>
      _$PatientHistoryFromJson(json);

  final List<ClinicalAction> allowed;
  final List<HistoryItem> items;
  @JsonKey(includeIfNull: true)
  final NoKnownAllergy? noKnownAllergy;
  final String patientId;
  @JsonKey(includeIfNull: true)
  final PatientSays? patientSays;
  @JsonKey(includeIfNull: true)
  final HistoryReviewed? reviewed;

  Map<String, Object?> toJson() => _$PatientHistoryToJson(this);
}
