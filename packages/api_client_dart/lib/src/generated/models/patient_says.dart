// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_word.dart';

part 'patient_says.g.dart';

@JsonSerializable()
class PatientSays {
  const PatientSays({
    required this.allergies,
    required this.at,
    required this.chronic,
    required this.medicines,
  });

  factory PatientSays.fromJson(Map<String, Object?> json) =>
      _$PatientSaysFromJson(json);

  @JsonKey(includeIfNull: true)
  final PatientWord? allergies;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final PatientWord? chronic;
  @JsonKey(includeIfNull: true)
  final PatientWord? medicines;

  Map<String, Object?> toJson() => _$PatientSaysToJson(this);
}
