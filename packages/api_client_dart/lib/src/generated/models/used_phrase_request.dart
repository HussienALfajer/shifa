// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'used_phrase_request.g.dart';

@JsonSerializable()
class UsedPhraseRequest {
  const UsedPhraseRequest({required this.commandId});

  factory UsedPhraseRequest.fromJson(Map<String, Object?> json) =>
      _$UsedPhraseRequestFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$UsedPhraseRequestToJson(this);
}
