// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'failed_clinic.dart';
import 'my_appointment.dart';

part 'my_appointment_list.g.dart';

@JsonSerializable()
class MyAppointmentList {
  const MyAppointmentList({
    required this.failed,
    required this.nextCursor,
    required this.past,
    required this.upcoming,
  });

  factory MyAppointmentList.fromJson(Map<String, Object?> json) =>
      _$MyAppointmentListFromJson(json);

  final List<FailedClinic> failed;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final List<MyAppointment> past;
  final List<MyAppointment> upcoming;

  Map<String, Object?> toJson() => _$MyAppointmentListToJson(this);
}
