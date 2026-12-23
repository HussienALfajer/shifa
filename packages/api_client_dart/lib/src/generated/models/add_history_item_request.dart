// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_severity.dart';
import 'history_type.dart';

part 'add_history_item_request.g.dart';

@JsonSerializable()
class AddHistoryItemRequest {
  const AddHistoryItemRequest({
    required this.type,
    this.flagged = false,
    this.agent,
    this.anticoagulant,
    this.code,
    this.dose,
    this.expectedDate,
    this.listVersion,
    this.name,
    this.reaction,
    this.severity,
    this.sinceYear,
    this.text,
    this.year,
  });

  factory AddHistoryItemRequest.fromJson(Map<String, Object?> json) =>
      _$AddHistoryItemRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? agent;
  @JsonKey(includeIfNull: false)
  final bool? anticoagulant;
  @JsonKey(includeIfNull: false)
  final String? code;
  @JsonKey(includeIfNull: false)
  final String? dose;
  @JsonKey(includeIfNull: false)
  final String? expectedDate;
  final bool flagged;
  @JsonKey(includeIfNull: false)
  final String? listVersion;
  @JsonKey(includeIfNull: false)
  final String? name;
  @JsonKey(includeIfNull: false)
  final String? reaction;
  @JsonKey(includeIfNull: false)
  final AllergySeverity? severity;
  @JsonKey(includeIfNull: false)
  final int? sinceYear;
  @JsonKey(includeIfNull: false)
  final String? text;
  final HistoryType type;
  @JsonKey(includeIfNull: false)
  final int? year;

  Map<String, Object?> toJson() => _$AddHistoryItemRequestToJson(this);
}
