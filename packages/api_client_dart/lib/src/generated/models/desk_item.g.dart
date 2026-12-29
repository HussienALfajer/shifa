// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskItem _$DeskItemFromJson(Map<String, dynamic> json) => DeskItem(
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  choice: json['choice'] == null
      ? null
      : PlanChoice.fromJson(json['choice'] as Map<String, dynamic>),
  id: json['id'] as String,
  minutes: (json['minutes'] as num).toInt(),
  name: json['name'] as String,
  phase: (json['phase'] as num).toInt(),
  state: $enumDecode(_$PlanItemStateEnumMap, json['state']),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
  net: json['net'] == null
      ? null
      : Money.fromJson(json['net'] as Map<String, dynamic>),
);

Map<String, dynamic> _$DeskItemToJson(DeskItem instance) => <String, dynamic>{
  'area': instance.area,
  'choice': instance.choice,
  'id': instance.id,
  'minutes': instance.minutes,
  'name': instance.name,
  'net': ?instance.net,
  'phase': instance.phase,
  'state': instance.state,
  'teeth': instance.teeth,
};

const _$MouthAreaEnumMap = {
  MouthArea.mouth: 'mouth',
  MouthArea.upper: 'upper',
  MouthArea.lower: 'lower',
  MouthArea.q1: 'q1',
  MouthArea.q2: 'q2',
  MouthArea.q3: 'q3',
  MouthArea.q4: 'q4',
};

const _$PlanItemStateEnumMap = {
  PlanItemState.draft: 'draft',
  PlanItemState.offered: 'offered',
  PlanItemState.accepted: 'accepted',
  PlanItemState.declined: 'declined',
  PlanItemState.expired: 'expired',
  PlanItemState.done: 'done',
  PlanItemState.cancelled: 'cancelled',
  PlanItemState.impossible: 'impossible',
};
