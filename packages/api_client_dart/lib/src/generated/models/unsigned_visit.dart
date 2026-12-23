// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'unsigned_patient.dart';

part 'unsigned_visit.g.dart';

@JsonSerializable()
class UnsignedVisit {
  const UnsignedVisit({
    required this.ageHours,
    required this.branchId,
    required this.patient,
    required this.ready,
    required this.startedAt,
    required this.visitId,
    required this.visitType,
  });

  factory UnsignedVisit.fromJson(Map<String, Object?> json) =>
      _$UnsignedVisitFromJson(json);

  final int ageHours;
  final String branchId;
  final UnsignedPatient patient;
  final bool ready;
  final DateTime startedAt;
  final String visitId;
  final String visitType;

  Map<String, Object?> toJson() => _$UnsignedVisitToJson(this);
}
