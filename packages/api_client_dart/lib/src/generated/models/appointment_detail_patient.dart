// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sex.dart';

part 'appointment_detail_patient.g.dart';

@JsonSerializable()
class AppointmentDetailPatient {
  const AppointmentDetailPatient({
    required this.birthDate,
    required this.contactPhone,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
    required this.sex,
  });

  factory AppointmentDetailPatient.fromJson(Map<String, Object?> json) =>
      _$AppointmentDetailPatientFromJson(json);

  final String birthDate;
  @JsonKey(includeIfNull: true)
  final String? contactPhone;
  final String displayName;
  final int fileNumber;
  final String id;
  final int noShowCount;
  final Sex sex;

  Map<String, Object?> toJson() => _$AppointmentDetailPatientToJson(this);
}
