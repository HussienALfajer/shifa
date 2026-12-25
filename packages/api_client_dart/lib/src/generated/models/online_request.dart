// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_doctor.dart';
import 'online_request_kind.dart';
import 'online_request_person.dart';
import 'online_request_type.dart';
import 'online_source.dart';
import 'similar_chart.dart';

part 'online_request.g.dart';

@JsonSerializable()
class OnlineRequest {
  const OnlineRequest({
    required this.appointmentId,
    required this.at,
    required this.decideBy,
    required this.doctor,
    required this.from,
    required this.kind,
    required this.noShows,
    required this.number,
    required this.person,
    required this.similar,
    required this.source,
    required this.startsAt,
    required this.type,
    required this.updatedAt,
  });

  factory OnlineRequest.fromJson(Map<String, Object?> json) =>
      _$OnlineRequestFromJson(json);

  final String appointmentId;
  final DateTime at;
  final DateTime decideBy;
  final AppointmentDoctor doctor;
  @JsonKey(includeIfNull: true)
  final DateTime? from;
  final OnlineRequestKind kind;
  @JsonKey(includeIfNull: true)
  final int? noShows;
  @JsonKey(includeIfNull: true)
  final int? number;
  final OnlineRequestPerson person;
  @JsonKey(includeIfNull: true)
  final SimilarChart? similar;
  final OnlineSource source;
  final DateTime startsAt;
  final OnlineRequestType type;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$OnlineRequestToJson(this);
}
