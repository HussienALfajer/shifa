// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'restore_message_wordings.g.dart';

@JsonSerializable()
class RestoreMessageWordings {
  const RestoreMessageWordings({
    required this.commandId,
    required this.expectVersion,
  });

  factory RestoreMessageWordings.fromJson(Map<String, Object?> json) =>
      _$RestoreMessageWordingsFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$RestoreMessageWordingsToJson(this);
}
