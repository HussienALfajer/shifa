// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_turn.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyTurn _$MyTurnFromJson(Map<String, dynamic> json) => MyTurn(
  ahead: (json['ahead'] as num?)?.toInt(),
  aheadEstimated: json['aheadEstimated'] as bool,
  delayMinutes: (json['delayMinutes'] as num?)?.toInt(),
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  now: (json['now'] as num?)?.toInt(),
  startsAt: DateTime.parse(json['startsAt'] as String),
  state: $enumDecode(_$MyTurnStateEnumMap, json['state']),
  yours: (json['yours'] as num?)?.toInt(),
);

Map<String, dynamic> _$MyTurnToJson(MyTurn instance) => <String, dynamic>{
  'ahead': instance.ahead,
  'aheadEstimated': instance.aheadEstimated,
  'delayMinutes': instance.delayMinutes,
  'expectedAt': instance.expectedAt?.toIso8601String(),
  'now': instance.now,
  'startsAt': instance.startsAt.toIso8601String(),
  'state': instance.state,
  'yours': instance.yours,
};

const _$MyTurnStateEnumMap = {
  MyTurnState.beforeArrival: 'before_arrival',
  MyTurnState.waiting: 'waiting',
  MyTurnState.called: 'called',
  MyTurnState.inRoom: 'in_room',
  MyTurnState.done: 'done',
};
