// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_channel_name.dart';
import 'message_event.dart';
import 'message_reason.dart';
import 'message_state.dart';

part 'message_head.g.dart';

@JsonSerializable()
class MessageHead {
  const MessageHead({
    required this.appointmentId,
    required this.at,
    required this.byName,
    required this.channel,
    required this.dueAt,
    required this.dueDate,
    required this.event,
    required this.id,
    required this.reason,
    required this.state,
    required this.subjectAt,
  });

  factory MessageHead.fromJson(Map<String, Object?> json) =>
      _$MessageHeadFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? appointmentId;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final MessageChannelName? channel;
  @JsonKey(includeIfNull: true)
  final DateTime? dueAt;
  @JsonKey(includeIfNull: true)
  final String? dueDate;
  final MessageEvent event;
  final String id;
  @JsonKey(includeIfNull: true)
  final MessageReason? reason;
  final MessageState state;
  @JsonKey(includeIfNull: true)
  final DateTime? subjectAt;

  Map<String, Object?> toJson() => _$MessageHeadToJson(this);
}
