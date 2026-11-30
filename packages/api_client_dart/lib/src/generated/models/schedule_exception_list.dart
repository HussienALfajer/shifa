// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'schedule_exception.dart';

part 'schedule_exception_list.g.dart';

@JsonSerializable()
class ScheduleExceptionList {
  const ScheduleExceptionList({
    required this.items,
    required this.timeZone,
    required this.total,
  });

  factory ScheduleExceptionList.fromJson(Map<String, Object?> json) =>
      _$ScheduleExceptionListFromJson(json);

  final List<ScheduleException> items;
  final String timeZone;
  final int total;

  Map<String, Object?> toJson() => _$ScheduleExceptionListToJson(this);
}
