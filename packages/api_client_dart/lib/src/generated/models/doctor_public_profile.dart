// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'profile_clinic.dart';

part 'doctor_public_profile.g.dart';

@JsonSerializable()
class DoctorPublicProfile {
  const DoctorPublicProfile({
    required this.clinics,
    required this.photo,
    required this.text,
    required this.version,
  });

  factory DoctorPublicProfile.fromJson(Map<String, Object?> json) =>
      _$DoctorPublicProfileFromJson(json);

  final List<ProfileClinic> clinics;
  @JsonKey(includeIfNull: true)
  final String? photo;
  @JsonKey(includeIfNull: true)
  final String? text;
  final int version;

  Map<String, Object?> toJson() => _$DoctorPublicProfileToJson(this);
}
