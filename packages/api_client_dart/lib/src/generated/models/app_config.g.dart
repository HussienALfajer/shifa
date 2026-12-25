// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_config.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppConfig _$AppConfigFromJson(Map<String, dynamic> json) => AppConfig(
  latest: json['latest'] as String,
  maintenanceUntil: json['maintenanceUntil'] == null
      ? null
      : DateTime.parse(json['maintenanceUntil'] as String),
  oldest: json['oldest'] as String,
  supportPhone: json['supportPhone'] as String?,
  minSdk: (json['minSdk'] as num?)?.toInt(),
);

Map<String, dynamic> _$AppConfigToJson(AppConfig instance) => <String, dynamic>{
  'latest': instance.latest,
  'maintenanceUntil': instance.maintenanceUntil?.toIso8601String(),
  'minSdk': ?instance.minSdk,
  'oldest': instance.oldest,
  'supportPhone': instance.supportPhone,
};
