// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_reminders.g.dart';

@JsonSerializable()
class PlanReminders {
  const PlanReminders({required this.clinicOn, required this.onValue});

  factory PlanReminders.fromJson(Map<String, Object?> json) =>
      _$PlanRemindersFromJson(json);

  final bool clinicOn;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;

  Map<String, Object?> toJson() => _$PlanRemindersToJson(this);
}
