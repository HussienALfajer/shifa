// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'room.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Room _$RoomFromJson(Map<String, dynamic> json) => Room(
  archivedAt: json['archivedAt'] == null
      ? null
      : DateTime.parse(json['archivedAt'] as String),
  branchId: json['branchId'] as String,
  futureCount: (json['futureCount'] as num).toInt(),
  id: json['id'] as String,
  kind: $enumDecode(_$RoomKindEnumMap, json['kind']),
  name: json['name'] as String,
  order: (json['order'] as num).toInt(),
  todayCount: (json['todayCount'] as num).toInt(),
  typeNames: (json['typeNames'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
  movedToNeedsMoving: (json['movedToNeedsMoving'] as num?)?.toInt(),
);

Map<String, dynamic> _$RoomToJson(Room instance) => <String, dynamic>{
  'archivedAt': instance.archivedAt?.toIso8601String(),
  'branchId': instance.branchId,
  'futureCount': instance.futureCount,
  'id': instance.id,
  'kind': instance.kind,
  'movedToNeedsMoving': ?instance.movedToNeedsMoving,
  'name': instance.name,
  'order': instance.order,
  'todayCount': instance.todayCount,
  'typeNames': instance.typeNames,
  'updatedAt': instance.updatedAt.toIso8601String(),
};

const _$RoomKindEnumMap = {
  RoomKind.room: 'room',
  RoomKind.chair: 'chair',
  RoomKind.device: 'device',
};
