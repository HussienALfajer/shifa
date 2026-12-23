// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_severity.dart';

part 'change_history_item_request.g.dart';

@JsonSerializable()
class ChangeHistoryItemRequest {
  const ChangeHistoryItemRequest({
    required this.expectVersion,
    this.agent,
    this.anticoagulant,
    this.code,
    this.dose,
    this.expectedDate,
    this.flagged,
    this.listVersion,
    this.name,
    this.reaction,
    this.severity,
    this.sinceYear,
    this.text,
    this.year,
  });

  factory ChangeHistoryItemRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeHistoryItemRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? agent;
  @JsonKey(includeIfNull: false)
  final bool? anticoagulant;
  @JsonKey(includeIfNull: false)
  final String? code;
  @JsonKey(includeIfNull: false)
  final String? dose;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? expectedDate;
  @JsonKey(includeIfNull: false)
  final bool? flagged;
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
  @JsonKey(includeIfNull: false)
  final int? year;

  Map<String, Object?> toJson() => _$ChangeHistoryItemRequestToJson(this);
}
