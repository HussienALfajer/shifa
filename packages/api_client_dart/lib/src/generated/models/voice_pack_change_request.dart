// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'voice_pack_change_request.g.dart';

@JsonSerializable()
class VoicePackChangeRequest {
  const VoicePackChangeRequest({required this.expectedUpdatedAt});

  factory VoicePackChangeRequest.fromJson(Map<String, Object?> json) =>
      _$VoicePackChangeRequestFromJson(json);

  final DateTime expectedUpdatedAt;

  Map<String, Object?> toJson() => _$VoicePackChangeRequestToJson(this);
}
