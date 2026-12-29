// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_plan_request.g.dart';

@JsonSerializable()
class StopPlanRequest {
  const StopPlanRequest({
    required this.commandId,
    required this.expectVersion,
    required this.reason,
    this.items,
  });

  factory StopPlanRequest.fromJson(Map<String, Object?> json) =>
      _$StopPlanRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final List<String>? items;
  final String reason;

  Map<String, Object?> toJson() => _$StopPlanRequestToJson(this);
}
