// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'excess_as.dart';
import 'stop_versions_input.dart';

part 'stop_charged_request.g.dart';

@JsonSerializable()
class StopChargedRequest {
  const StopChargedRequest({
    required this.commandId,
    required this.excessAs,
    required this.itemIds,
    required this.reason,
    required this.versions,
  });

  factory StopChargedRequest.fromJson(Map<String, Object?> json) =>
      _$StopChargedRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: true)
  final ExcessAs? excessAs;
  final List<String> itemIds;
  final String reason;
  final StopVersionsInput versions;

  Map<String, Object?> toJson() => _$StopChargedRequestToJson(this);
}
