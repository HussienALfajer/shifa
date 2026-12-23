// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileLink _$FileLinkFromJson(Map<String, dynamic> json) => FileLink(
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  url: json['url'] as String,
);

Map<String, dynamic> _$FileLinkToJson(FileLink instance) => <String, dynamic>{
  'expiresAt': instance.expiresAt.toIso8601String(),
  'url': instance.url,
};
