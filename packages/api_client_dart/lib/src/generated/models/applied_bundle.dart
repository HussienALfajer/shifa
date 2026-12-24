// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'planned_follow_up.dart';

part 'applied_bundle.g.dart';

@JsonSerializable()
class AppliedBundle {
  const AppliedBundle({
    required this.applicationId,
    required this.appliedAt,
    required this.followUp,
    required this.name,
  });

  factory AppliedBundle.fromJson(Map<String, Object?> json) =>
      _$AppliedBundleFromJson(json);

  final String applicationId;
  final DateTime appliedAt;
  @JsonKey(includeIfNull: true)
  final PlannedFollowUp? followUp;
  final String name;

  Map<String, Object?> toJson() => _$AppliedBundleToJson(this);
}
