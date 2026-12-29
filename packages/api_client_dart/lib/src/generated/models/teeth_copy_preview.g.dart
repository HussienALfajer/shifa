// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'teeth_copy_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TeethCopyPreview _$TeethCopyPreviewFromJson(Map<String, dynamic> json) =>
    TeethCopyPreview(
      copy: MouthCopy.fromJson(json['copy'] as Map<String, dynamic>),
      versions: (json['versions'] as List<dynamic>)
          .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$TeethCopyPreviewToJson(TeethCopyPreview instance) =>
    <String, dynamic>{'copy': instance.copy, 'versions': instance.versions};
