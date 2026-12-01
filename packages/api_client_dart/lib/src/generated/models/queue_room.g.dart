// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_room.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueRoom _$QueueRoomFromJson(Map<String, dynamic> json) => QueueRoom(
  id: json['id'] as String,
  name: json['name'] as String,
  source: $enumDecode(_$QueueRoomSourceEnumMap, json['source']),
);

Map<String, dynamic> _$QueueRoomToJson(QueueRoom instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'source': instance.source,
};

const _$QueueRoomSourceEnumMap = {
  QueueRoomSource.appointment: 'appointment',
  QueueRoomSource.day: 'day',
  QueueRoomSource.valueDefault: 'default',
};
