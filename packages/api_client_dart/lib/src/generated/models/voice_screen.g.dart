// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_screen.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceScreen _$VoiceScreenFromJson(Map<String, dynamic> json) => VoiceScreen(
  correction: (json['correction'] as num).toInt(),
  name: json['name'] as String?,
  screenId: json['screenId'] as String?,
  sound: SoundState.fromJson(json['sound'] as Map<String, dynamic>),
  speaks: json['speaks'] as bool,
);

Map<String, dynamic> _$VoiceScreenToJson(VoiceScreen instance) =>
    <String, dynamic>{
      'correction': instance.correction,
      'name': instance.name,
      'screenId': instance.screenId,
      'sound': instance.sound,
      'speaks': instance.speaks,
    };
