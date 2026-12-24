// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_queue_voice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveQueueVoice _$SaveQueueVoiceFromJson(Map<String, dynamic> json) =>
    SaveQueueVoice(
      branchId: json['branchId'] as String,
      enabled: json['enabled'] as bool,
      expectedUpdatedAt: json['expectedUpdatedAt'] == null
          ? null
          : DateTime.parse(json['expectedUpdatedAt'] as String),
      periods: (json['periods'] as List<dynamic>)
          .map((e) => VoicePeriod.fromJson(e as Map<String, dynamic>))
          .toList(),
      rooms: (json['rooms'] as List<dynamic>)
          .map((e) => SaveVoiceRoom.fromJson(e as Map<String, dynamic>))
          .toList(),
      screens: (json['screens'] as List<dynamic>)
          .map((e) => SaveVoiceScreen.fromJson(e as Map<String, dynamic>))
          .toList(),
      times: (json['times'] as num).toInt(),
      volume: (json['volume'] as num).toInt(),
    );

Map<String, dynamic> _$SaveQueueVoiceToJson(SaveQueueVoice instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'enabled': instance.enabled,
      'expectedUpdatedAt': instance.expectedUpdatedAt?.toIso8601String(),
      'periods': instance.periods,
      'rooms': instance.rooms,
      'screens': instance.screens,
      'times': instance.times,
      'volume': instance.volume,
    };
