// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'history_source.dart';

part 'file_disease.g.dart';

@JsonSerializable()
class FileDisease {
  const FileDisease({
    required this.historyItemId,
    required this.name,
    required this.sinceYear,
    required this.source,
  });

  factory FileDisease.fromJson(Map<String, Object?> json) =>
      _$FileDiseaseFromJson(json);

  final String historyItemId;
  final String name;
  @JsonKey(includeIfNull: true)
  final int? sinceYear;
  final HistorySource source;

  Map<String, Object?> toJson() => _$FileDiseaseToJson(this);
}
