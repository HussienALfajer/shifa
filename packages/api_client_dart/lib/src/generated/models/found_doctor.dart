// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'fee.dart';
import 'medical_specialty.dart';
import 'online_state.dart';
import 'public_doctor_branch.dart';
import 'public_title.dart';

part 'found_doctor.g.dart';

@JsonSerializable()
class FoundDoctor {
  const FoundDoctor({
    required this.address,
    required this.branches,
    required this.clinicName,
    required this.fee,
    required this.name,
    required this.online,
    required this.photoUrl,
    required this.places,
    required this.slug,
    required this.specialty,
    required this.text,
    required this.title,
    required this.verified,
  });

  factory FoundDoctor.fromJson(Map<String, Object?> json) =>
      _$FoundDoctorFromJson(json);

  final String address;
  final List<PublicDoctorBranch> branches;
  final String clinicName;
  final Fee fee;
  final String name;
  final OnlineState online;
  @JsonKey(includeIfNull: true)
  final String? photoUrl;
  final List<String> places;
  final String slug;
  final MedicalSpecialty specialty;
  @JsonKey(includeIfNull: true)
  final String? text;
  final PublicTitle title;
  final bool verified;

  Map<String, Object?> toJson() => _$FoundDoctorToJson(this);
}
