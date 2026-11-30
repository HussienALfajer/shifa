// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_blocked.dart';
import 'calendar_card.dart';
import 'calendar_queue.dart';
import 'calendar_shift.dart';

part 'calendar_doctor.g.dart';

@JsonSerializable()
class CalendarDoctor {
  const CalendarDoctor({
    required this.appointments,
    required this.blocked,
    required this.memberId,
    required this.name,
    required this.queues,
    required this.shifts,
    required this.specialty,
  });

  factory CalendarDoctor.fromJson(Map<String, Object?> json) =>
      _$CalendarDoctorFromJson(json);

  final List<CalendarCard> appointments;
  final List<CalendarBlocked> blocked;
  final String memberId;
  final String name;
  final List<CalendarQueue> queues;
  final List<CalendarShift> shifts;
  @JsonKey(includeIfNull: true)
  final String? specialty;

  Map<String, Object?> toJson() => _$CalendarDoctorToJson(this);
}
