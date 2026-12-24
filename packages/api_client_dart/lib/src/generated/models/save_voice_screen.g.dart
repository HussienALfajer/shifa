// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_voice_screen.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveVoiceScreen _$SaveVoiceScreenFromJson(Map<String, dynamic> json) =>
    SaveVoiceScreen(
      correction: (json['correction'] as num).toInt(),
      screenId: json['screenId'] as String?,
      speaks: json['speaks'] as bool,
    );

Map<String, dynamic> _$SaveVoiceScreenToJson(SaveVoiceScreen instance) =>
    <String, dynamic>{
      'correction': instance.correction,
      'screenId': instance.screenId,
      'speaks': instance.speaks,
    };
