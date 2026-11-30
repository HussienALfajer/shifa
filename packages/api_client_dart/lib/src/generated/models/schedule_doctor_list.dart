// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'schedule_doctor.dart';

part 'schedule_doctor_list.g.dart';

@JsonSerializable()
class ScheduleDoctorList {
  const ScheduleDoctorList({required this.doctors, required this.timeZone});

  factory ScheduleDoctorList.fromJson(Map<String, Object?> json) =>
      _$ScheduleDoctorListFromJson(json);

  final List<ScheduleDoctor> doctors;
  final String timeZone;

  Map<String, Object?> toJson() => _$ScheduleDoctorListToJson(this);
}
