// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'set_release_request.g.dart';

@JsonSerializable()
class SetReleaseRequest {
  const SetReleaseRequest({
    required this.commandId,
    required this.expectVersion,
    required this.shown,
  });

  factory SetReleaseRequest.fromJson(Map<String, Object?> json) =>
      _$SetReleaseRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final bool shown;

  Map<String, Object?> toJson() => _$SetReleaseRequestToJson(this);
}
