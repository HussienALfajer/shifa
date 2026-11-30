// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'room_archive_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoomArchivePreview _$RoomArchivePreviewFromJson(Map<String, dynamic> json) =>
    RoomArchivePreview(
      futureCount: (json['futureCount'] as num).toInt(),
      typeNames: (json['typeNames'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$RoomArchivePreviewToJson(RoomArchivePreview instance) =>
    <String, dynamic>{
      'futureCount': instance.futureCount,
      'typeNames': instance.typeNames,
    };
