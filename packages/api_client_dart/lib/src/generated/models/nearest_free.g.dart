// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'nearest_free.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NearestFree _$NearestFreeFromJson(Map<String, dynamic> json) => NearestFree(
  roomId: json['roomId'] as String?,
  start: DateTime.parse(json['start'] as String),
);

Map<String, dynamic> _$NearestFreeToJson(NearestFree instance) =>
    <String, dynamic>{
      'roomId': instance.roomId,
      'start': instance.start.toIso8601String(),
    };
