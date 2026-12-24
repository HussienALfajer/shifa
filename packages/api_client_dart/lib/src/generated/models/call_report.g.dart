// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallReport _$CallReportFromJson(Map<String, dynamic> json) => CallReport(
  at: DateTime.parse(json['at'] as String),
  callId: json['callId'] as String,
  reason: $enumDecodeNullable(_$CallOutcomeReasonEnumMap, json['reason']),
  result: $enumDecode(_$CallOutcomeEnumMap, json['result']),
);

Map<String, dynamic> _$CallReportToJson(CallReport instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'callId': instance.callId,
      'reason': instance.reason,
      'result': instance.result,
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
