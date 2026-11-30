// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_type_counts.g.dart';

@JsonSerializable()
class AppointmentTypeCounts {
  const AppointmentTypeCounts({required this.active, required this.archived});

  factory AppointmentTypeCounts.fromJson(Map<String, Object?> json) =>
      _$AppointmentTypeCountsFromJson(json);

  final int active;
  final int archived;

  Map<String, Object?> toJson() => _$AppointmentTypeCountsToJson(this);
}
