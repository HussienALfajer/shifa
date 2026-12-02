// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ValidationIssueReason {
  @JsonValue('time_zone')
  timeZone('time_zone'),
  @JsonValue('overlap_same_day')
  overlapSameDay('overlap_same_day'),
  @JsonValue('end_before_start')
  endBeforeStart('end_before_start'),
  @JsonValue('after_midnight')
  afterMidnight('after_midnight'),
  @JsonValue('shorter_than_step')
  shorterThanStep('shorter_than_step'),
  @JsonValue('capacity_range')
  capacityRange('capacity_range'),
  @JsonValue('effective_date')
  effectiveDate('effective_date'),
  @JsonValue('range')
  range('range'),
  @JsonValue('past')
  past('past'),
  @JsonValue('not_offered')
  notOffered('not_offered'),
  @JsonValue('room_not_of_type')
  roomNotOfType('room_not_of_type'),
  @JsonValue('too_short')
  tooShort('too_short'),
  @JsonValue('move_target')
  moveTarget('move_target'),
  @JsonValue('show_by')
  showBy('show_by');

  const ValidationIssueReason(this.json);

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
