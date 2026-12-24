// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'marked_voice_clip.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MarkedVoiceClip _$MarkedVoiceClipFromJson(Map<String, dynamic> json) =>
    MarkedVoiceClip(
      clip: VoiceClip.fromJson(json['clip'] as Map<String, dynamic>),
      pack: VoicePackHead.fromJson(json['pack'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$MarkedVoiceClipToJson(MarkedVoiceClip instance) =>
    <String, dynamic>{'clip': instance.clip, 'pack': instance.pack};
