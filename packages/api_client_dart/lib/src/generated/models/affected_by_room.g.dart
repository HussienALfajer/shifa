// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'affected_by_room.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AffectedByRoom _$AffectedByRoomFromJson(Map<String, dynamic> json) =>
    AffectedByRoom(
      count: (json['count'] as num).toInt(),
      name: json['name'] as String,
      roomId: json['roomId'] as String,
    );

Map<String, dynamic> _$AffectedByRoomToJson(AffectedByRoom instance) =>
    <String, dynamic>{
      'count': instance.count,
      'name': instance.name,
      'roomId': instance.roomId,
    };
