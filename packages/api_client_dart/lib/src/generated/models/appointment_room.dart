// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_room.g.dart';

@JsonSerializable()
class AppointmentRoom {
  const AppointmentRoom({required this.id, required this.name});

  factory AppointmentRoom.fromJson(Map<String, Object?> json) =>
      _$AppointmentRoomFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$AppointmentRoomToJson(this);
}
