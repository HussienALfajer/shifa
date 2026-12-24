// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'agree_to_show_request.g.dart';

@JsonSerializable()
class AgreeToShowRequest {
  const AgreeToShowRequest({
    required this.agreed,
    required this.commandId,
    required this.expectVersion,
  });

  factory AgreeToShowRequest.fromJson(Map<String, Object?> json) =>
      _$AgreeToShowRequestFromJson(json);

  final bool agreed;
  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$AgreeToShowRequestToJson(this);
}
