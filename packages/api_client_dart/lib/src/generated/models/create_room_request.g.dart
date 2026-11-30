// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_room_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateRoomRequest _$CreateRoomRequestFromJson(Map<String, dynamic> json) =>
    CreateRoomRequest(
      branchId: json['branchId'] as String,
      kind: $enumDecode(_$RoomKindEnumMap, json['kind']),
      name: json['name'] as String,
    );

Map<String, dynamic> _$CreateRoomRequestToJson(CreateRoomRequest instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'kind': instance.kind,
      'name': instance.name,
    };

const _$RoomKindEnumMap = {
  RoomKind.room: 'room',
  RoomKind.chair: 'chair',
  RoomKind.device: 'device',
};
