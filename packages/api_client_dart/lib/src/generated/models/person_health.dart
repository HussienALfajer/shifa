// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'blood_group.dart';
import 'health_answer.dart';
import 'health_clinic.dart';

part 'person_health.g.dart';

@JsonSerializable()
class PersonHealth {
  const PersonHealth({
    required this.allergies,
    required this.blood,
    required this.chronic,
    required this.medicines,
    required this.personId,
    required this.readOnly,
    required this.sharedWith,
    required this.unavailable,
    required this.updatedAt,
    required this.version,
  });

  factory PersonHealth.fromJson(Map<String, Object?> json) =>
      _$PersonHealthFromJson(json);

  @JsonKey(includeIfNull: true)
  final HealthAnswer? allergies;
  @JsonKey(includeIfNull: true)
  final BloodGroup? blood;
  @JsonKey(includeIfNull: true)
  final HealthAnswer? chronic;
  @JsonKey(includeIfNull: true)
  final HealthAnswer? medicines;
  final String personId;
  final bool readOnly;
  final List<HealthClinic> sharedWith;
  final List<String> unavailable;
  @JsonKey(includeIfNull: true)
  final DateTime? updatedAt;
  final int version;

  Map<String, Object?> toJson() => _$PersonHealthToJson(this);
}
