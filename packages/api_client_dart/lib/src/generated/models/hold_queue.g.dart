// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'hold_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HoldQueue _$HoldQueueFromJson(Map<String, dynamic> json) => HoldQueue(
  date: json['date'] as PublicDay,
  shiftId: json['shiftId'] as WallTime,
);

Map<String, dynamic> _$HoldQueueToJson(HoldQueue instance) => <String, dynamic>{
  'date': instance.date,
  'shiftId': instance.shiftId,
};
