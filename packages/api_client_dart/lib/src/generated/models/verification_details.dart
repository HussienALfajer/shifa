// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';
import 'public_day.dart';

part 'verification_details.g.dart';

@JsonSerializable()
class VerificationDetails {
  const VerificationDetails({
    required this.licenceEndsOn,
    required this.licenceNumber,
    required this.name,
    required this.specialty,
  });

  factory VerificationDetails.fromJson(Map<String, Object?> json) =>
      _$VerificationDetailsFromJson(json);

  @JsonKey(includeIfNull: true)
  final PublicDay? licenceEndsOn;
  final String licenceNumber;
  final String name;
  final MedicalSpecialty specialty;

  Map<String, Object?> toJson() => _$VerificationDetailsToJson(this);
}
