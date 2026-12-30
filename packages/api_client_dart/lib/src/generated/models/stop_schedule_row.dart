// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'stop_schedule_row.g.dart';

@JsonSerializable()
class StopScheduleRow {
  const StopScheduleRow({
    required this.after,
    required this.before,
    required this.dueDate,
    required this.invoiceId,
  });

  factory StopScheduleRow.fromJson(Map<String, Object?> json) =>
      _$StopScheduleRowFromJson(json);

  final Money after;
  final Money before;
  @JsonKey(includeIfNull: true)
  final String? dueDate;
  final String invoiceId;

  Map<String, Object?> toJson() => _$StopScheduleRowToJson(this);
}
