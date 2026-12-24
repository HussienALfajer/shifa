// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_head.dart';
import 'opt_in.dart';

part 'message_history.g.dart';

@JsonSerializable()
class MessageHistory {
  const MessageHistory({
    required this.items,
    required this.nextCursor,
    required this.optIn,
  });

  factory MessageHistory.fromJson(Map<String, Object?> json) =>
      _$MessageHistoryFromJson(json);

  final List<MessageHead> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final OptIn optIn;

  Map<String, Object?> toJson() => _$MessageHistoryToJson(this);
}
