// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_turn.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyTurn _$MyTurnFromJson(Map<String, dynamic> json) => MyTurn(
  ahead: (json['ahead'] as num?)?.toInt(),
  aheadEstimated: json['aheadEstimated'] as bool,
  alerts: TurnAlerts.fromJson(json['alerts'] as Map<String, dynamic>),
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$MyTurnActEnumMap, e))
      .toList(),
  arrival: $enumDecodeNullable(_$TurnArrivalEnumMap, json['arrival']),
  calls: (json['calls'] as List<dynamic>)
      .map((e) => TurnCall.fromJson(e as Map<String, dynamic>))
      .toList(),
  delayMinutes: (json['delayMinutes'] as num?)?.toInt(),
  delayReason: $enumDecodeNullable(
    _$QueueDelayReasonEnumMap,
    json['delayReason'],
  ),
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  leaveAt: json['leaveAt'] == null
      ? null
      : DateTime.parse(json['leaveAt'] as String),
  now: (json['now'] as num?)?.toInt(),
  room: json['room'] as String,
  shiftStartsAt: DateTime.parse(json['shiftStartsAt'] as String),
  startsAt: DateTime.parse(json['startsAt'] as String),
  state: $enumDecode(_$MyTurnStateEnumMap, json['state']),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
  yours: (json['yours'] as num?)?.toInt(),
);

Map<String, dynamic> _$MyTurnToJson(MyTurn instance) => <String, dynamic>{
  'ahead': instance.ahead,
  'aheadEstimated': instance.aheadEstimated,
  'alerts': instance.alerts,
  'allowed': instance.allowed,
  'arrival': instance.arrival,
  'calls': instance.calls,
  'delayMinutes': instance.delayMinutes,
  'delayReason': instance.delayReason,
  'expectedAt': instance.expectedAt?.toIso8601String(),
  'leaveAt': instance.leaveAt?.toIso8601String(),
  'now': instance.now,
  'room': instance.room,
  'shiftStartsAt': instance.shiftStartsAt.toIso8601String(),
  'startsAt': instance.startsAt.toIso8601String(),
  'state': instance.state,
  'updatedAt': instance.updatedAt.toIso8601String(),
  'yours': instance.yours,
};

const _$MyTurnActEnumMap = {
  MyTurnAct.checkIn: 'check_in',
  MyTurnAct.cancel: 'cancel',
  MyTurnAct.alerts: 'alerts',
};

const _$TurnArrivalEnumMap = {
  TurnArrival.patient: 'patient',
  TurnArrival.staff: 'staff',
  TurnArrival.undone: 'undone',
};

const _$QueueDelayReasonEnumMap = {
  QueueDelayReason.lateStart: 'late_start',
  QueueDelayReason.emergencyCase: 'emergency_case',
  QueueDelayReason.longProcedure: 'long_procedure',
  QueueDelayReason.other: 'other',
};

const _$MyTurnStateEnumMap = {
  MyTurnState.beforeArrival: 'before_arrival',
  MyTurnState.waiting: 'waiting',
  MyTurnState.called: 'called',
  MyTurnState.inRoom: 'in_room',
  MyTurnState.done: 'done',
  MyTurnState.passed: 'passed',
  MyTurnState.stopped: 'stopped',
  MyTurnState.dayOff: 'day_off',
  MyTurnState.cancelled: 'cancelled',
};
