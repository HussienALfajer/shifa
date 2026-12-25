// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'undo_arrival_request.g.dart';

@JsonSerializable()
class UndoArrivalRequest {
  const UndoArrivalRequest({
    required this.commandId,
    required this.deviceTime,
    required this.expectVersion,
    this.deviceId,
  });

  factory UndoArrivalRequest.fromJson(Map<String, Object?> json) =>
      _$UndoArrivalRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  final int expectVersion;

  Map<String, Object?> toJson() => _$UndoArrivalRequestToJson(this);
}
