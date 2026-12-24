// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_page_request.g.dart';

@JsonSerializable()
class StopPageRequest {
  const StopPageRequest({required this.commandId, required this.expectVersion});

  factory StopPageRequest.fromJson(Map<String, Object?> json) =>
      _$StopPageRequestFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$StopPageRequestToJson(this);
}
