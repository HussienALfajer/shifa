// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_doctor.g.dart';

@JsonSerializable()
class AppointmentDoctor {
  const AppointmentDoctor({required this.memberId, required this.name});

  factory AppointmentDoctor.fromJson(Map<String, Object?> json) =>
      _$AppointmentDoctorFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$AppointmentDoctorToJson(this);
}
