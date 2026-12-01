// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum NeedsMovingCause {
  @JsonValue('doctor_left_branch')
  doctorLeftBranch('doctor_left_branch'),
  @JsonValue('branch_closure')
  branchClosure('branch_closure'),
  @JsonValue('doctor_leave')
  doctorLeave('doctor_leave'),
  @JsonValue('room_archived')
  roomArchived('room_archived'),
  @JsonValue('type_limits')
  typeLimits('type_limits'),
  @JsonValue('hours_changed')
  hoursChanged('hours_changed');

  const NeedsMovingCause(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
