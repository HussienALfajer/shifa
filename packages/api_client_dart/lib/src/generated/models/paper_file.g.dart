// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_file.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperFile _$PaperFileFromJson(Map<String, dynamic> json) => PaperFile(
  bytes: (json['bytes'] as num?)?.toInt(),
  canShare: json['canShare'] as bool,
  mime: $enumDecode(_$PaperMimeEnumMap, json['mime']),
  sha256: json['sha256'] as String?,
);

Map<String, dynamic> _$PaperFileToJson(PaperFile instance) => <String, dynamic>{
  'bytes': instance.bytes,
  'canShare': instance.canShare,
  'mime': instance.mime,
  'sha256': instance.sha256,
};

const _$PaperMimeEnumMap = {
  PaperMime.undefined0: 'application/pdf',
  PaperMime.undefined1: 'image/jpeg',
  PaperMime.undefined2: 'image/png',
  PaperMime.undefined3: 'image/webp',
};
