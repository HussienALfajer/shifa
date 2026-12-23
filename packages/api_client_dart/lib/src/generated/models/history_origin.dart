// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'history_source.dart';

part 'history_origin.g.dart';

@JsonSerializable()
class HistoryOrigin {
  const HistoryOrigin({
    required this.fileNumber,
    required this.recordedAt,
    required this.recordedByName,
    required this.source,
  });

  factory HistoryOrigin.fromJson(Map<String, Object?> json) =>
      _$HistoryOriginFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? fileNumber;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final HistorySource source;

  Map<String, Object?> toJson() => _$HistoryOriginToJson(this);
}
