// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_room_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateRoomRequest _$UpdateRoomRequestFromJson(Map<String, dynamic> json) =>
    UpdateRoomRequest(
      expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
      kind: $enumDecodeNullable(_$RoomKindEnumMap, json['kind']),
      name: json['name'] as String?,
    );

Map<String, dynamic> _$UpdateRoomRequestToJson(UpdateRoomRequest instance) =>
    <String, dynamic>{
      'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
      'kind': ?instance.kind,
      'name': ?instance.name,
    };

const _$RoomKindEnumMap = {
  RoomKind.room: 'room',
  RoomKind.chair: 'chair',
  RoomKind.device: 'device',
};
