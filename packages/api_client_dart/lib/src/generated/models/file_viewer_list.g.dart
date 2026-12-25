// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_viewer_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileViewerList _$FileViewerListFromJson(Map<String, dynamic> json) =>
    FileViewerList(
      items: (json['items'] as List<dynamic>)
          .map((e) => FileViewer.fromJson(e as Map<String, dynamic>))
          .toList(),
      unavailable: (json['unavailable'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$FileViewerListToJson(FileViewerList instance) =>
    <String, dynamic>{
      'items': instance.items,
      'unavailable': instance.unavailable,
    };
