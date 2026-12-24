// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';

part 'public_other_doctor.g.dart';

@JsonSerializable()
class PublicOtherDoctor {
  const PublicOtherDoctor({
    required this.name,
    required this.photoUrl,
    required this.slug,
    required this.specialty,
  });

  factory PublicOtherDoctor.fromJson(Map<String, Object?> json) =>
      _$PublicOtherDoctorFromJson(json);

  final String name;
  @JsonKey(includeIfNull: true)
  final String? photoUrl;
  final String slug;
  final MedicalSpecialty specialty;

  Map<String, Object?> toJson() => _$PublicOtherDoctorToJson(this);
}
