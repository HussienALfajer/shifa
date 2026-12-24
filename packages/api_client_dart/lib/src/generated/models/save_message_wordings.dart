// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_message_wordings.g.dart';

@JsonSerializable()
class SaveMessageWordings {
  const SaveMessageWordings({
    required this.commandId,
    required this.expectVersion,
    required this.items,
  });

  factory SaveMessageWordings.fromJson(Map<String, Object?> json) =>
      _$SaveMessageWordingsFromJson(json);

  final String commandId;
  final int expectVersion;
  final List<String> items;

  Map<String, Object?> toJson() => _$SaveMessageWordingsToJson(this);
}
