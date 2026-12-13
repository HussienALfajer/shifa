// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_movement.dart';

part 'patient_movements.g.dart';

@JsonSerializable()
class PatientMovements {
  const PatientMovements({required this.items, required this.nextCursor});

  factory PatientMovements.fromJson(Map<String, Object?> json) =>
      _$PatientMovementsFromJson(json);

  final List<PatientMovement> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;

  Map<String, Object?> toJson() => _$PatientMovementsToJson(this);
}
