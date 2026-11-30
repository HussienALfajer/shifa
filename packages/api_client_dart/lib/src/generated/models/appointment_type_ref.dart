// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_type_ref.g.dart';

@JsonSerializable()
class AppointmentTypeRef {
  const AppointmentTypeRef({
    required this.colour,
    required this.durationMinutes,
    required this.id,
    required this.name,
  });

  factory AppointmentTypeRef.fromJson(Map<String, Object?> json) =>
      _$AppointmentTypeRefFromJson(json);

  final String colour;
  final int durationMinutes;
  final String id;
  final String name;

  Map<String, Object?> toJson() => _$AppointmentTypeRefToJson(this);
}
