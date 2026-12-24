// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'leave_span.g.dart';

@JsonSerializable()
class LeaveSpan {
  const LeaveSpan({
    required this.days,
    required this.firstDayAfter,
    required this.from,
    required this.to,
  });

  factory LeaveSpan.fromJson(Map<String, Object?> json) =>
      _$LeaveSpanFromJson(json);

  final int days;
  final String firstDayAfter;
  final String from;
  final String to;

  Map<String, Object?> toJson() => _$LeaveSpanToJson(this);
}
