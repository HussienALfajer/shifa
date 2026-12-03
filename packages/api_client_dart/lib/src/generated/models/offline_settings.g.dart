// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineSettings _$OfflineSettingsFromJson(Map<String, dynamic> json) =>
    OfflineSettings(
      branch: QueueBranchSettings.fromJson(
        json['branch'] as Map<String, dynamic>,
      ),
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => OfflineDoctorSetting.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OfflineSettingsToJson(OfflineSettings instance) =>
    <String, dynamic>{'branch': instance.branch, 'doctors': instance.doctors};
