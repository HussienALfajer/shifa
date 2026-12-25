// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';

part 'doctor_search.g.dart';

@JsonSerializable()
class DoctorSearch {
  const DoctorSearch({
    this.area,
    this.city,
    this.cursor,
    this.specialty,
    this.text,
  });

  factory DoctorSearch.fromJson(Map<String, Object?> json) =>
      _$DoctorSearchFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? area;
  @JsonKey(includeIfNull: false)
  final String? city;
  @JsonKey(includeIfNull: false)
  final String? cursor;
  @JsonKey(includeIfNull: false)
  final MedicalSpecialty? specialty;
  @JsonKey(includeIfNull: false)
  final String? text;

  Map<String, Object?> toJson() => _$DoctorSearchToJson(this);
}
