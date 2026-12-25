// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'free_time_day.dart';
import 'online_hold.dart';

part 'free_time.g.dart';

@JsonSerializable()
class FreeTime {
  const FreeTime({
    required this.days,
    required this.earliest,
    required this.holds,
    required this.nextFreeDate,
    required this.timeZone,
  });

  factory FreeTime.fromJson(Map<String, Object?> json) =>
      _$FreeTimeFromJson(json);

  final List<FreeTimeDay> days;
  @JsonKey(includeIfNull: true)
  final DateTime? earliest;
  final List<OnlineHold> holds;
  @JsonKey(includeIfNull: true)
  final String? nextFreeDate;
  final String timeZone;

  Map<String, Object?> toJson() => _$FreeTimeToJson(this);
}
