// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_room.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoiceRoom _$VoiceRoomFromJson(Map<String, dynamic> json) => VoiceRoom(
  doctorName: json['doctorName'] as String?,
  name: json['name'] as String,
  phraseKey: json['phraseKey'] as String?,
  renamedFrom: json['renamedFrom'] as String?,
  roomId: json['roomId'] as String,
  sharedWith: (json['sharedWith'] as List<dynamic>)
      .map((e) => VoiceRoomRef.fromJson(e as Map<String, dynamic>))
      .toList(),
  suggestedKey: json['suggestedKey'] as String?,
);

Map<String, dynamic> _$VoiceRoomToJson(VoiceRoom instance) => <String, dynamic>{
  'doctorName': instance.doctorName,
  'name': instance.name,
  'phraseKey': instance.phraseKey,
  'renamedFrom': instance.renamedFrom,
  'roomId': instance.roomId,
  'sharedWith': instance.sharedWith,
  'suggestedKey': instance.suggestedKey,
};
