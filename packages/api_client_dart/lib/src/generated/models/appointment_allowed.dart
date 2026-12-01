// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_allowed.g.dart';

@JsonSerializable()
class AppointmentAllowed {
  const AppointmentAllowed({
    required this.arrive,
    required this.cancel,
    required this.confirm,
    required this.noShow,
    required this.reschedule,
  });

  factory AppointmentAllowed.fromJson(Map<String, Object?> json) =>
      _$AppointmentAllowedFromJson(json);

  final bool arrive;
  final bool cancel;
  final bool confirm;
  final bool noShow;
  final bool reschedule;

  Map<String, Object?> toJson() => _$AppointmentAllowedToJson(this);
}
