// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_room.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarRoom _$CalendarRoomFromJson(Map<String, dynamic> json) => CalendarRoom(
  appointments: (json['appointments'] as List<dynamic>)
      .map((e) => CalendarCard.fromJson(e as Map<String, dynamic>))
      .toList(),
  id: json['id'] as String,
  kind: $enumDecode(_$RoomKindEnumMap, json['kind']),
  name: json['name'] as String,
  order: (json['order'] as num).toInt(),
);

Map<String, dynamic> _$CalendarRoomToJson(CalendarRoom instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'id': instance.id,
      'kind': instance.kind,
      'name': instance.name,
      'order': instance.order,
    };

const _$RoomKindEnumMap = {
  RoomKind.room: 'room',
  RoomKind.chair: 'chair',
  RoomKind.device: 'device',
};
