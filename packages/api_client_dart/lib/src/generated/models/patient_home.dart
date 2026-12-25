// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'home_new_papers.dart';
import 'home_turn.dart';
import 'my_appointment.dart';

part 'patient_home.g.dart';

@JsonSerializable()
class PatientHome {
  const PatientHome({
    required this.consentNeeded,
    required this.newPapers,
    required this.total,
    required this.turns,
    required this.unavailable,
    required this.unread,
    required this.upcoming,
  });

  factory PatientHome.fromJson(Map<String, Object?> json) =>
      _$PatientHomeFromJson(json);

  final List<String> consentNeeded;
  final List<HomeNewPapers> newPapers;
  final int total;
  final List<HomeTurn> turns;
  final List<String> unavailable;
  final int unread;
  final List<MyAppointment> upcoming;

  Map<String, Object?> toJson() => _$PatientHomeToJson(this);
}
