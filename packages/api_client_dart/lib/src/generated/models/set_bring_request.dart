// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'set_bring_request.g.dart';

@JsonSerializable()
class SetBringRequest {
  const SetBringRequest({
    required this.bring,
    required this.commandId,
    required this.expectVersion,
  });

  factory SetBringRequest.fromJson(Map<String, Object?> json) =>
      _$SetBringRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? bring;
  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$SetBringRequestToJson(this);
}
