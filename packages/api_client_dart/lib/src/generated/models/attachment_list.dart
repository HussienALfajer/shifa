// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attachment_summary.dart';
import 'clinical_action.dart';

part 'attachment_list.g.dart';

@JsonSerializable()
class AttachmentList {
  const AttachmentList({
    required this.allowed,
    required this.hiddenCount,
    required this.items,
  });

  factory AttachmentList.fromJson(Map<String, Object?> json) =>
      _$AttachmentListFromJson(json);

  final List<ClinicalAction> allowed;
  @JsonKey(includeIfNull: true)
  final int? hiddenCount;
  final List<AttachmentSummary> items;

  Map<String, Object?> toJson() => _$AttachmentListToJson(this);
}
