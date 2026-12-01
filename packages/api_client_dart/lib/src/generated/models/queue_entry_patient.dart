// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_entry_patient.g.dart';

@JsonSerializable()
class QueueEntryPatient {
  const QueueEntryPatient({
    required this.ageYears,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
  });

  factory QueueEntryPatient.fromJson(Map<String, Object?> json) =>
      _$QueueEntryPatientFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ageYears;
  final String displayName;
  final int fileNumber;
  final String id;
  final int noShowCount;

  Map<String, Object?> toJson() => _$QueueEntryPatientToJson(this);
}
