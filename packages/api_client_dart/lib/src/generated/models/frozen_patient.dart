// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_age.dart';
import 'sex.dart';

part 'frozen_patient.g.dart';

@JsonSerializable()
class FrozenPatient {
  const FrozenPatient({
    required this.age,
    required this.fileNumber,
    required this.name,
    required this.sex,
  });

  factory FrozenPatient.fromJson(Map<String, Object?> json) =>
      _$FrozenPatientFromJson(json);

  final ClinicalAge age;
  final int fileNumber;
  final String name;
  final Sex sex;

  Map<String, Object?> toJson() => _$FrozenPatientToJson(this);
}
