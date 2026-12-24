// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_room.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineRoom _$OfflineRoomFromJson(Map<String, dynamic> json) => OfflineRoom(
  id: json['id'] as String,
  name: json['name'] as String,
  phraseKey: json['phraseKey'] as String?,
);

Map<String, dynamic> _$OfflineRoomToJson(OfflineRoom instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'phraseKey': instance.phraseKey,
    };
