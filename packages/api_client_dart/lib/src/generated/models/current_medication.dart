// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'history_source.dart';

part 'current_medication.g.dart';

@JsonSerializable()
class CurrentMedication {
  const CurrentMedication({
    required this.anticoagulant,
    required this.documentId,
    required this.dose,
    required this.historyItemId,
    required this.name,
    required this.source,
  });

  factory CurrentMedication.fromJson(Map<String, Object?> json) =>
      _$CurrentMedicationFromJson(json);

  final bool anticoagulant;
  @JsonKey(includeIfNull: true)
  final String? documentId;
  @JsonKey(includeIfNull: true)
  final String? dose;
  final String historyItemId;
  final String name;
  final HistorySource source;

  Map<String, Object?> toJson() => _$CurrentMedicationToJson(this);
}
