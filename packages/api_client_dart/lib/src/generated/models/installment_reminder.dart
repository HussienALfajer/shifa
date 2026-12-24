// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_state.dart';

part 'installment_reminder.g.dart';

@JsonSerializable()
class InstallmentReminder {
  const InstallmentReminder({
    required this.at,
    required this.dueOn,
    required this.state,
  });

  factory InstallmentReminder.fromJson(Map<String, Object?> json) =>
      _$InstallmentReminderFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? at;
  final String dueOn;
  final MessageState state;

  Map<String, Object?> toJson() => _$InstallmentReminderToJson(this);
}
