// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_app_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAppSettings _$PatientAppSettingsFromJson(Map<String, dynamic> json) =>
    PatientAppSettings(
      appSince: json['appSince'] as String?,
      branches: (json['branches'] as List<dynamic>)
          .map((e) => PatientAppBranch.fromJson(e as Map<String, dynamic>))
          .toList(),
      kinds: PatientAppKinds.fromJson(json['kinds'] as Map<String, dynamic>),
      nearDefault: (json['nearDefault'] as num).toInt(),
      selfCheckIn: json['selfCheckIn'] as bool,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$PatientAppSettingsToJson(PatientAppSettings instance) =>
    <String, dynamic>{
      'appSince': instance.appSince,
      'branches': instance.branches,
      'kinds': instance.kinds,
      'nearDefault': instance.nearDefault,
      'selfCheckIn': instance.selfCheckIn,
      'version': instance.version,
    };
