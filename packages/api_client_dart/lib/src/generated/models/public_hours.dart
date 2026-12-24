// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'open_range.dart';

part 'public_hours.g.dart';

@JsonSerializable()
class PublicHours {
  const PublicHours({required this.ranges, required this.weekday});

  factory PublicHours.fromJson(Map<String, Object?> json) =>
      _$PublicHoursFromJson(json);

  final List<OpenRange> ranges;
  final int weekday;

  Map<String, Object?> toJson() => _$PublicHoursToJson(this);
}
