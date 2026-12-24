// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_profile_text_request.g.dart';

@JsonSerializable()
class SaveProfileTextRequest {
  const SaveProfileTextRequest({
    required this.commandId,
    required this.expectVersion,
    required this.text,
  });

  factory SaveProfileTextRequest.fromJson(Map<String, Object?> json) =>
      _$SaveProfileTextRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final String? text;

  Map<String, Object?> toJson() => _$SaveProfileTextRequestToJson(this);
}
