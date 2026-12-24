// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_head.dart';
import 'task.dart';

part 'message_sent_again.g.dart';

@JsonSerializable()
class MessageSentAgain {
  const MessageSentAgain({required this.message, required this.task});

  factory MessageSentAgain.fromJson(Map<String, Object?> json) =>
      _$MessageSentAgainFromJson(json);

  final MessageHead message;
  @JsonKey(includeIfNull: true)
  final Task? task;

  Map<String, Object?> toJson() => _$MessageSentAgainToJson(this);
}
