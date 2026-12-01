// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'calendar_patient.g.dart';

@JsonSerializable()
class CalendarPatient {
  const CalendarPatient({
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
    this.contactPhone,
  });

  factory CalendarPatient.fromJson(Map<String, Object?> json) =>
      _$CalendarPatientFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? contactPhone;
  final String displayName;
  final int fileNumber;
  final String id;
  final int noShowCount;

  Map<String, Object?> toJson() => _$CalendarPatientToJson(this);
}
