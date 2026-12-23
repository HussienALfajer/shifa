// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'change_phrase_request.g.dart';

@JsonSerializable()
class ChangePhraseRequest {
  const ChangePhraseRequest({
    required this.expectVersion,
    this.label,
    this.linkId,
    this.text,
  });

  factory ChangePhraseRequest.fromJson(Map<String, Object?> json) =>
      _$ChangePhraseRequestFromJson(json);

  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? label;
  @JsonKey(includeIfNull: false)
  final String? linkId;
  @JsonKey(includeIfNull: false)
  final String? text;

  Map<String, Object?> toJson() => _$ChangePhraseRequestToJson(this);
}
