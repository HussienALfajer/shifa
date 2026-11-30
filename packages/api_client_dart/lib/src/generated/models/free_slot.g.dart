// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'free_slot.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FreeSlot _$FreeSlotFromJson(Map<String, dynamic> json) => FreeSlot(
  freeRoomIds: (json['freeRoomIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  shiftId: json['shiftId'] as WallTime,
  start: DateTime.parse(json['start'] as String),
  taken: json['taken'] as bool?,
);

Map<String, dynamic> _$FreeSlotToJson(FreeSlot instance) => <String, dynamic>{
  'freeRoomIds': instance.freeRoomIds,
  'shiftId': instance.shiftId,
  'start': instance.start.toIso8601String(),
  'taken': ?instance.taken,
};
