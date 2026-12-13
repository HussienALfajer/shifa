// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'patient_movement_kind.dart';

part 'patient_movement.g.dart';

@JsonSerializable()
class PatientMovement {
  const PatientMovement({
    required this.amount,
    required this.at,
    required this.byName,
    required this.kind,
    required this.number,
    required this.ref,
  });

  factory PatientMovement.fromJson(Map<String, Object?> json) =>
      _$PatientMovementFromJson(json);

  final Money amount;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final PatientMovementKind kind;
  @JsonKey(includeIfNull: true)
  final String? number;
  final String ref;

  Map<String, Object?> toJson() => _$PatientMovementToJson(this);
}
