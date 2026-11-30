// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_colour.dart';

part 'update_appointment_type_request.g.dart';

@JsonSerializable()
class UpdateAppointmentTypeRequest {
  const UpdateAppointmentTypeRequest({
    required this.expectedUpdatedAt,
    this.bufferMinutes,
    this.colour,
    this.doctorIds,
    this.durationMinutes,
    this.name,
    this.roomIds,
  });

  factory UpdateAppointmentTypeRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateAppointmentTypeRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final int? bufferMinutes;
  @JsonKey(includeIfNull: false)
  final BookingColour? colour;
  @JsonKey(includeIfNull: false)
  final List<String>? doctorIds;
  @JsonKey(includeIfNull: false)
  final int? durationMinutes;
  final DateTime expectedUpdatedAt;
  @JsonKey(includeIfNull: false)
  final String? name;
  @JsonKey(includeIfNull: false)
  final List<String>? roomIds;

  Map<String, Object?> toJson() => _$UpdateAppointmentTypeRequestToJson(this);
}
