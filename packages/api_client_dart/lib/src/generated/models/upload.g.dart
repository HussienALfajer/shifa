// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'upload.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Upload _$UploadFromJson(Map<String, dynamic> json) => Upload(
  chunkSize: (json['chunkSize'] as num).toInt(),
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  offset: (json['offset'] as num).toInt(),
  size: (json['size'] as num).toInt(),
  uploadId: json['uploadId'] as String,
);

Map<String, dynamic> _$UploadToJson(Upload instance) => <String, dynamic>{
  'chunkSize': instance.chunkSize,
  'expiresAt': instance.expiresAt.toIso8601String(),
  'offset': instance.offset,
  'size': instance.size,
  'uploadId': instance.uploadId,
};
