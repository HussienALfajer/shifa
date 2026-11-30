// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_colour.dart';

part 'create_appointment_type_request.g.dart';

@JsonSerializable()
class CreateAppointmentTypeRequest {
  const CreateAppointmentTypeRequest({
    required this.bufferMinutes,
    required this.colour,
    required this.doctorIds,
    required this.durationMinutes,
    required this.name,
    required this.roomIds,
  });

  factory CreateAppointmentTypeRequest.fromJson(Map<String, Object?> json) =>
      _$CreateAppointmentTypeRequestFromJson(json);

  final int bufferMinutes;
  final BookingColour colour;
  @JsonKey(includeIfNull: true)
  final List<String>? doctorIds;
  final int durationMinutes;
  final String name;
  final List<String> roomIds;

  Map<String, Object?> toJson() => _$CreateAppointmentTypeRequestToJson(this);
}
