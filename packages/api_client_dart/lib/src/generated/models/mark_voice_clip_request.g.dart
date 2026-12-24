// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mark_voice_clip_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MarkVoiceClipRequest _$MarkVoiceClipRequestFromJson(
  Map<String, dynamic> json,
) => MarkVoiceClipRequest(
  playedToEnd: json['playedToEnd'] as bool,
  reviewer: json['reviewer'] as String,
  sha256: json['sha256'] as String,
  verdict: $enumDecode(_$VoiceVerdictEnumMap, json['verdict']),
);

Map<String, dynamic> _$MarkVoiceClipRequestToJson(
  MarkVoiceClipRequest instance,
) => <String, dynamic>{
  'playedToEnd': instance.playedToEnd,
  'reviewer': instance.reviewer,
  'sha256': instance.sha256,
  'verdict': instance.verdict,
};

const _$VoiceVerdictEnumMap = {
  VoiceVerdict.right: 'right',
  VoiceVerdict.wrong: 'wrong',
};
