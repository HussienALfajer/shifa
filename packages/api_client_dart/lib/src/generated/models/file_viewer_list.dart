// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'file_viewer.dart';

part 'file_viewer_list.g.dart';

@JsonSerializable()
class FileViewerList {
  const FileViewerList({required this.items, required this.unavailable});

  factory FileViewerList.fromJson(Map<String, Object?> json) =>
      _$FileViewerListFromJson(json);

  final List<FileViewer> items;
  final List<String> unavailable;

  Map<String, Object?> toJson() => _$FileViewerListToJson(this);
}
