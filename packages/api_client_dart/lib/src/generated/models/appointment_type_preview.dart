// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'affected_by_doctor.dart';
import 'affected_by_room.dart';

part 'appointment_type_preview.g.dart';

@JsonSerializable()
class AppointmentTypePreview {
  const AppointmentTypePreview({
    required this.affectedCount,
    required this.byDoctor,
    required this.byRoom,
  });

  factory AppointmentTypePreview.fromJson(Map<String, Object?> json) =>
      _$AppointmentTypePreviewFromJson(json);

  final int affectedCount;
  final List<AffectedByDoctor> byDoctor;
  final List<AffectedByRoom> byRoom;

  Map<String, Object?> toJson() => _$AppointmentTypePreviewToJson(this);
}
