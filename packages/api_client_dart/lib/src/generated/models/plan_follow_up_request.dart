// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'follow_up_interval.dart';

part 'plan_follow_up_request.g.dart';

@JsonSerializable()
class PlanFollowUpRequest {
  const PlanFollowUpRequest({
    required this.commandId,
    required this.interval,
    this.date,
  });

  factory PlanFollowUpRequest.fromJson(Map<String, Object?> json) =>
      _$PlanFollowUpRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? date;
  @JsonKey(includeIfNull: true)
  final FollowUpInterval? interval;

  Map<String, Object?> toJson() => _$PlanFollowUpRequestToJson(this);
}
