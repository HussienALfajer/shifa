// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'message_text.g.dart';

@JsonSerializable()
class MessageText {
  const MessageText({required this.text});

  factory MessageText.fromJson(Map<String, Object?> json) =>
      _$MessageTextFromJson(json);

  final String text;

  Map<String, Object?> toJson() => _$MessageTextToJson(this);
}
