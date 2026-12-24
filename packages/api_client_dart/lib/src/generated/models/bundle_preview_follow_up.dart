// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'planned_follow_up.dart';
import 'visit_planned_follow_up.dart';

part 'bundle_preview_follow_up.g.dart';

@JsonSerializable()
class BundlePreviewFollowUp {
  const BundlePreviewFollowUp({required this.planned, required this.replaces});

  factory BundlePreviewFollowUp.fromJson(Map<String, Object?> json) =>
      _$BundlePreviewFollowUpFromJson(json);

  final PlannedFollowUp planned;
  @JsonKey(includeIfNull: true)
  final VisitPlannedFollowUp? replaces;

  Map<String, Object?> toJson() => _$BundlePreviewFollowUpToJson(this);
}
