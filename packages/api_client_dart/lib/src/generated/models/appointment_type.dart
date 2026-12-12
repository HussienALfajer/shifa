// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_colour.dart';

part 'appointment_type.g.dart';

@JsonSerializable()
class AppointmentType {
  const AppointmentType({
    required this.archivedAt,
    required this.bufferMinutes,
    required this.colour,
    required this.defaultServiceId,
    required this.doctorIds,
    required this.doctorNames,
    required this.durationMinutes,
    required this.futureCount,
    required this.id,
    required this.lastUsedAt,
    required this.name,
    required this.roomBranchIds,
    required this.roomIds,
    required this.roomNames,
    required this.updatedAt,
    required this.usedCount,
  });

  factory AppointmentType.fromJson(Map<String, Object?> json) =>
      _$AppointmentTypeFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? archivedAt;
  final int bufferMinutes;
  final BookingColour colour;
  @JsonKey(includeIfNull: true)
  final String? defaultServiceId;
  @JsonKey(includeIfNull: true)
  final List<String>? doctorIds;
  final List<String> doctorNames;
  final int durationMinutes;
  final int futureCount;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? lastUsedAt;
  final String name;
  final List<String> roomBranchIds;
  final List<String> roomIds;
  final List<String> roomNames;
  final DateTime updatedAt;
  final int usedCount;

  Map<String, Object?> toJson() => _$AppointmentTypeToJson(this);
}
