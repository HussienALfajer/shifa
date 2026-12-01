// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_walk_in_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueWalkInDoctor _$QueueWalkInDoctorFromJson(Map<String, dynamic> json) =>
    QueueWalkInDoctor(
      ahead: (json['ahead'] as num).toInt(),
      available: json['available'] as bool,
      delayMinutes: (json['delayMinutes'] as num?)?.toInt(),
      expectedAt: json['expectedAt'] == null
          ? null
          : DateTime.parse(json['expectedAt'] as String),
      memberId: json['memberId'] as String,
      mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
      name: json['name'] as String,
      nextNumber: (json['nextNumber'] as num).toInt(),
      overCapacity: json['overCapacity'] as bool,
      placeAfter: (json['placeAfter'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      queueId: json['queueId'] as String,
      reason: $enumDecodeNullable(
        _$QueueWalkInUnavailableEnumMap,
        json['reason'],
      ),
      room: json['room'] == null
          ? null
          : QueueRoom.fromJson(json['room'] as Map<String, dynamic>),
      rule: QueueWalkInRuleView.fromJson(json['rule'] as Map<String, dynamic>),
      startsAt: json['startsAt'] == null
          ? null
          : DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$QueueWalkInDoctorToJson(QueueWalkInDoctor instance) =>
    <String, dynamic>{
      'ahead': instance.ahead,
      'available': instance.available,
      'delayMinutes': instance.delayMinutes,
      'expectedAt': instance.expectedAt?.toIso8601String(),
      'memberId': instance.memberId,
      'mode': instance.mode,
      'name': instance.name,
      'nextNumber': instance.nextNumber,
      'overCapacity': instance.overCapacity,
      'placeAfter': instance.placeAfter,
      'queueId': instance.queueId,
      'reason': instance.reason,
      'room': instance.room,
      'rule': instance.rule,
      'startsAt': instance.startsAt?.toIso8601String(),
    };

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};

const _$QueueWalkInUnavailableEnumMap = {
  QueueWalkInUnavailable.beforeShift: 'before_shift',
  QueueWalkInUnavailable.ended: 'ended',
};
