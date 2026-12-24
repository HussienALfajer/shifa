// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_pack_check.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePackCheck _$VoicePackCheckFromJson(Map<String, dynamic> json) =>
    VoicePackCheck(
      key: json['key'] as String,
      problem: $enumDecode(_$VoiceClipProblemEnumMap, json['problem']),
    );

Map<String, dynamic> _$VoicePackCheckToJson(VoicePackCheck instance) =>
    <String, dynamic>{'key': instance.key, 'problem': instance.problem};

const _$VoiceClipProblemEnumMap = {
  VoiceClipProblem.missing: 'missing',
  VoiceClipProblem.hash: 'hash',
  VoiceClipProblem.format: 'format',
  VoiceClipProblem.length: 'length',
  VoiceClipProblem.clipping: 'clipping',
  VoiceClipProblem.silent: 'silent',
  VoiceClipProblem.loudness: 'loudness',
};
