// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallResult _$CallResultFromJson(Map<String, dynamic> json) => CallResult(
  at: DateTime.parse(json['at'] as String),
  reason: $enumDecodeNullable(_$CallOutcomeReasonEnumMap, json['reason']),
  result: $enumDecode(_$CallOutcomeEnumMap, json['result']),
  screenId: json['screenId'] as String?,
  screenName: json['screenName'] as String?,
);

Map<String, dynamic> _$CallResultToJson(CallResult instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'reason': instance.reason,
      'result': instance.result,
      'screenId': instance.screenId,
      'screenName': instance.screenName,
    };

const _$CallOutcomeReasonEnumMap = {
  CallOutcomeReason.blocked: 'blocked',
  CallOutcomeReason.quiet: 'quiet',
  CallOutcomeReason.muted: 'muted',
  CallOutcomeReason.showOnly: 'show_only',
  CallOutcomeReason.clipMissing: 'clip_missing',
  CallOutcomeReason.clipStopped: 'clip_stopped',
  CallOutcomeReason.undone: 'undone',
  CallOutcomeReason.valueLate: 'late',
  CallOutcomeReason.voiceOff: 'voice_off',
};

const _$CallOutcomeEnumMap = {
  CallOutcome.voice: 'voice',
  CallOutcome.partial: 'partial',
  CallOutcome.chime: 'chime',
  CallOutcome.silent: 'silent',
  CallOutcome.missed: 'missed',
};
