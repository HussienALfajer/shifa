// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_state.dart';

part 'follow_up_reminder.g.dart';

@JsonSerializable()
class FollowUpReminder {
  const FollowUpReminder({required this.at, required this.state});

  factory FollowUpReminder.fromJson(Map<String, Object?> json) =>
      _$FollowUpReminderFromJson(json);

  final DateTime at;
  final MessageState state;

  Map<String, Object?> toJson() => _$FollowUpReminderToJson(this);
}
