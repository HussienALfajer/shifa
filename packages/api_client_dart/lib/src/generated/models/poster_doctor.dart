// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';

part 'poster_doctor.g.dart';

@JsonSerializable()
class PosterDoctor {
  const PosterDoctor({
    required this.name,
    required this.slug,
    required this.specialty,
  });

  factory PosterDoctor.fromJson(Map<String, Object?> json) =>
      _$PosterDoctorFromJson(json);

  final String name;
  final String slug;
  final MedicalSpecialty specialty;

  Map<String, Object?> toJson() => _$PosterDoctorToJson(this);
}
