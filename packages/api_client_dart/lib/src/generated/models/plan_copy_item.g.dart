// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_copy_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanCopyItem _$PlanCopyItemFromJson(Map<String, dynamic> json) => PlanCopyItem(
  appointment: json['appointment'] == null
      ? null
      : PlanItemBooking.fromJson(json['appointment'] as Map<String, dynamic>),
  before: json['before'] == null
      ? null
      : Money.fromJson(json['before'] as Map<String, dynamic>),
  charged: json['charged'] as bool,
  choice: json['choice'] == null
      ? null
      : PlanChoice.fromJson(json['choice'] as Map<String, dynamic>),
  doneOn: json['doneOn'] as String?,
  id: json['id'] as String,
  mark: json['mark'] == null
      ? null
      : PlanCopyMark.fromJson(json['mark'] as Map<String, dynamic>),
  mayAnswer: json['mayAnswer'] as bool,
  name: json['name'] as String,
  net: Money.fromJson(json['net'] as Map<String, dynamic>),
  phase: (json['phase'] as num).toInt(),
  place: json['place'] as String?,
  plain: json['plain'] as String,
  state: $enumDecode(_$PlanCopyItemStateEnumMap, json['state']),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => PlanCopyTooth.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PlanCopyItemToJson(PlanCopyItem instance) =>
    <String, dynamic>{
      'appointment': instance.appointment,
      'before': instance.before,
      'charged': instance.charged,
      'choice': instance.choice,
      'doneOn': instance.doneOn,
      'id': instance.id,
      'mark': instance.mark,
      'mayAnswer': instance.mayAnswer,
      'name': instance.name,
      'net': instance.net,
      'phase': instance.phase,
      'place': instance.place,
      'plain': instance.plain,
      'state': instance.state,
      'teeth': instance.teeth,
    };

const _$PlanCopyItemStateEnumMap = {
  PlanCopyItemState.offered: 'offered',
  PlanCopyItemState.accepted: 'accepted',
  PlanCopyItemState.declined: 'declined',
  PlanCopyItemState.expired: 'expired',
  PlanCopyItemState.done: 'done',
  PlanCopyItemState.cancelled: 'cancelled',
};
