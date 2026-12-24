// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_mute.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceMute _$VoiceMuteFromJson(Map<String, dynamic> json) => VoiceMute(
  mutedByName: json['mutedByName'] as String?,
  mutedUntil: json['mutedUntil'] == null
      ? null
      : DateTime.parse(json['mutedUntil'] as String),
);

Map<String, dynamic> _$VoiceMuteToJson(VoiceMute instance) => <String, dynamic>{
  'mutedByName': instance.mutedByName,
  'mutedUntil': instance.mutedUntil?.toIso8601String(),
};
