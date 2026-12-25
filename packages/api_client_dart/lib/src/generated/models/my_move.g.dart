// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_move.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyMove _$MyMoveFromJson(Map<String, dynamic> json) => MyMove(
  decideBy: DateTime.parse(json['decideBy'] as String),
  reason: $enumDecodeNullable(_$DeclineReasonEnumMap, json['reason']),
  startsAt: DateTime.parse(json['startsAt'] as String),
  state: $enumDecode(_$MyMoveStateEnumMap, json['state']),
);

Map<String, dynamic> _$MyMoveToJson(MyMove instance) => <String, dynamic>{
  'decideBy': instance.decideBy.toIso8601String(),
  'reason': instance.reason,
  'startsAt': instance.startsAt.toIso8601String(),
  'state': instance.state,
};

const _$DeclineReasonEnumMap = {
  DeclineReason.doctorUnavailable: 'doctor_unavailable',
  DeclineReason.otherDoctor: 'other_doctor',
  DeclineReason.callUs: 'call_us',
  DeclineReason.dayFull: 'day_full',
};

const _$MyMoveStateEnumMap = {
  MyMoveState.waiting: 'waiting',
  MyMoveState.declined: 'declined',
  MyMoveState.unanswered: 'unanswered',
};
