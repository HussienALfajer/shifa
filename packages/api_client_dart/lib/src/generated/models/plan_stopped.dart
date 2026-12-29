// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_stopped.g.dart';

@JsonSerializable()
class PlanStopped {
  const PlanStopped({
    required this.at,
    required this.byName,
    required this.reason,
  });

  factory PlanStopped.fromJson(Map<String, Object?> json) =>
      _$PlanStoppedFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final String reason;

  Map<String, Object?> toJson() => _$PlanStoppedToJson(this);
}
