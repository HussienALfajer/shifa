// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';

part 'my_doctor.g.dart';

@JsonSerializable()
class MyDoctor {
  const MyDoctor({
    required this.name,
    required this.slug,
    required this.specialty,
  });

  factory MyDoctor.fromJson(Map<String, Object?> json) =>
      _$MyDoctorFromJson(json);

  final String name;
  @JsonKey(includeIfNull: true)
  final String? slug;
  @JsonKey(includeIfNull: true)
  final MedicalSpecialty? specialty;

  Map<String, Object?> toJson() => _$MyDoctorToJson(this);
}
