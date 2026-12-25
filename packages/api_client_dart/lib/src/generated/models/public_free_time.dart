// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'next_free.dart';
import 'public_day.dart';
import 'public_free_day.dart';

part 'public_free_time.g.dart';

@JsonSerializable()
class PublicFreeTime {
  const PublicFreeTime({
    required this.days,
    required this.nearest,
    required this.needsApproval,
    required this.searchedUntil,
    required this.timeZone,
  });

  factory PublicFreeTime.fromJson(Map<String, Object?> json) =>
      _$PublicFreeTimeFromJson(json);

  final List<PublicFreeDay> days;
  final NextFree nearest;
  final bool needsApproval;
  final PublicDay searchedUntil;
  final String timeZone;

  Map<String, Object?> toJson() => _$PublicFreeTimeToJson(this);
}
