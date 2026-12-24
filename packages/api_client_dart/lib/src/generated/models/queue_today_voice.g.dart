// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_today_voice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueTodayVoice _$QueueTodayVoiceFromJson(Map<String, dynamic> json) =>
    QueueTodayVoice(
      enabled: json['enabled'] as bool,
      mutedByName: json['mutedByName'] as String?,
      mutedUntil: json['mutedUntil'] == null
          ? null
          : DateTime.parse(json['mutedUntil'] as String),
      window: json['window'] == null
          ? null
          : ScreenVoice.fromJson(json['window'] as Map<String, dynamic>),
      windowSound: SoundState.fromJson(
        json['windowSound'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$QueueTodayVoiceToJson(QueueTodayVoice instance) =>
    <String, dynamic>{
      'enabled': instance.enabled,
      'mutedByName': instance.mutedByName,
      'mutedUntil': instance.mutedUntil?.toIso8601String(),
      'window': instance.window,
      'windowSound': instance.windowSound,
    };
