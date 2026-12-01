// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'preview_appointment_type.g.dart';

@JsonSerializable()
class PreviewAppointmentType {
  const PreviewAppointmentType({required this.name});

  factory PreviewAppointmentType.fromJson(Map<String, Object?> json) =>
      _$PreviewAppointmentTypeFromJson(json);

  final String name;

  Map<String, Object?> toJson() => _$PreviewAppointmentTypeToJson(this);
}
