// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_phrase.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePhrase _$VoicePhraseFromJson(Map<String, dynamic> json) => VoicePhrase(
  group: $enumDecode(_$VoicePhraseGroupEnumMap, json['group']),
  key: json['key'] as String,
  text: json['text'] as String,
);

Map<String, dynamic> _$VoicePhraseToJson(VoicePhrase instance) =>
    <String, dynamic>{
      'group': instance.group,
      'key': instance.key,
      'text': instance.text,
    };

const _$VoicePhraseGroupEnumMap = {
  VoicePhraseGroup.clinic: 'clinic',
  VoicePhraseGroup.room: 'room',
  VoicePhraseGroup.chair: 'chair',
  VoicePhraseGroup.place: 'place',
};
