// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'add_phrase_request.g.dart';

@JsonSerializable()
class AddPhraseRequest {
  const AddPhraseRequest({
    required this.linkId,
    required this.text,
    this.label,
  });

  factory AddPhraseRequest.fromJson(Map<String, Object?> json) =>
      _$AddPhraseRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? label;
  final String linkId;
  final String text;

  Map<String, Object?> toJson() => _$AddPhraseRequestToJson(this);
}
