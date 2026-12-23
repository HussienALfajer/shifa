// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_severity.dart';
import 'history_source.dart';

part 'file_allergy.g.dart';

@JsonSerializable()
class FileAllergy {
  const FileAllergy({
    required this.agent,
    required this.historyItemId,
    required this.reaction,
    required this.severity,
    required this.source,
  });

  factory FileAllergy.fromJson(Map<String, Object?> json) =>
      _$FileAllergyFromJson(json);

  final String agent;
  final String historyItemId;
  @JsonKey(includeIfNull: true)
  final String? reaction;
  @JsonKey(includeIfNull: true)
  final AllergySeverity? severity;
  final HistorySource source;

  Map<String, Object?> toJson() => _$FileAllergyToJson(this);
}
