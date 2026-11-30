// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'calendar_leave.g.dart';

@JsonSerializable()
class CalendarLeave {
  const CalendarLeave({required this.memberId, required this.name});

  factory CalendarLeave.fromJson(Map<String, Object?> json) =>
      _$CalendarLeaveFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$CalendarLeaveToJson(this);
}
