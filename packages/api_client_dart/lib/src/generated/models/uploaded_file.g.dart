// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'uploaded_file.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UploadedFile _$UploadedFileFromJson(Map<String, dynamic> json) => UploadedFile(
  fileId: json['fileId'] as String,
  hasThumbnail: json['hasThumbnail'] as bool,
  height: (json['height'] as num?)?.toInt(),
  mime: $enumDecode(_$FileTypeEnumMap, json['mime']),
  pages: (json['pages'] as num?)?.toInt(),
  size: (json['size'] as num).toInt(),
  width: (json['width'] as num?)?.toInt(),
  previews: json['previews'] == null
      ? null
      : SigningPreviews.fromJson(json['previews'] as Map<String, dynamic>),
);

Map<String, dynamic> _$UploadedFileToJson(UploadedFile instance) =>
    <String, dynamic>{
      'fileId': instance.fileId,
      'hasThumbnail': instance.hasThumbnail,
      'height': instance.height,
      'mime': instance.mime,
      'pages': instance.pages,
      'previews': ?instance.previews,
      'size': instance.size,
      'width': instance.width,
    };

const _$FileTypeEnumMap = {
  FileType.undefined0: 'image/jpeg',
  FileType.undefined1: 'image/png',
  FileType.undefined2: 'image/webp',
  FileType.undefined3: 'application/pdf',
};
