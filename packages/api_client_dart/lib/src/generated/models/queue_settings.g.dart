// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueSettings _$QueueSettingsFromJson(Map<String, dynamic> json) =>
    QueueSettings(
      branch: QueueBranchSettings.fromJson(
        json['branch'] as Map<String, dynamic>,
      ),
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => QueueDoctorSetting.fromJson(e as Map<String, dynamic>))
          .toList(),
      rooms: (json['rooms'] as List<dynamic>)
          .map((e) => QueueSettingsRoom.fromJson(e as Map<String, dynamic>))
          .toList(),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$QueueSettingsToJson(QueueSettings instance) =>
    <String, dynamic>{
      'branch': instance.branch,
      'doctors': instance.doctors,
      'rooms': instance.rooms,
      'updatedAt': instance.updatedAt?.toIso8601String(),
    };
