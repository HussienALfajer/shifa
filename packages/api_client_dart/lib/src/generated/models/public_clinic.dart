// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_branch.dart';
import 'public_clinic_state.dart';
import 'public_doctor.dart';

part 'public_clinic.g.dart';

@JsonSerializable()
class PublicClinic {
  const PublicClinic({
    required this.address,
    required this.name,
    required this.phone,
    required this.state,
    this.branches,
    this.doctors,
    this.updatedAt,
  });

  factory PublicClinic.fromJson(Map<String, Object?> json) =>
      _$PublicClinicFromJson(json);

  final String address;
  @JsonKey(includeIfNull: false)
  final List<PublicBranch>? branches;
  @JsonKey(includeIfNull: false)
  final List<PublicDoctor>? doctors;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final PublicClinicState state;
  @JsonKey(includeIfNull: false)
  final DateTime? updatedAt;

  Map<String, Object?> toJson() => _$PublicClinicToJson(this);
}
