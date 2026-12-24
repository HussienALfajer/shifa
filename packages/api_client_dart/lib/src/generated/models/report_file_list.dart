// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_file.dart';

part 'report_file_list.g.dart';

@JsonSerializable()
class ReportFileList {
  const ReportFileList({required this.items});

  factory ReportFileList.fromJson(Map<String, Object?> json) =>
      _$ReportFileListFromJson(json);

  final List<ReportFile> items;

  Map<String, Object?> toJson() => _$ReportFileListToJson(this);
}
