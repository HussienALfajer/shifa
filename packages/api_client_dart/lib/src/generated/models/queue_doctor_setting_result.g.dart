// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_doctor_setting_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueDoctorSettingResult _$QueueDoctorSettingResultFromJson(
  Map<String, dynamic> json,
) => QueueDoctorSettingResult(
  appliesFrom: DateTime.parse(json['appliesFrom'] as String),
  doctor: QueueDoctorSetting.fromJson(json['doctor'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$QueueDoctorSettingResultToJson(
  QueueDoctorSettingResult instance,
) => <String, dynamic>{
  'appliesFrom': instance.appliesFrom.toIso8601String(),
  'doctor': instance.doctor,
  'updatedAt': instance.updatedAt.toIso8601String(),
};
