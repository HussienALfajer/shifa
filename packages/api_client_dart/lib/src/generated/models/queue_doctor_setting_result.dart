// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_doctor_setting.dart';

part 'queue_doctor_setting_result.g.dart';

@JsonSerializable()
class QueueDoctorSettingResult {
  const QueueDoctorSettingResult({
    required this.appliesFrom,
    required this.doctor,
    required this.updatedAt,
  });

  factory QueueDoctorSettingResult.fromJson(Map<String, Object?> json) =>
      _$QueueDoctorSettingResultFromJson(json);

  final DateTime appliesFrom;
  final QueueDoctorSetting doctor;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$QueueDoctorSettingResultToJson(this);
}
