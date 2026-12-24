// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'next_free.dart';
import 'public_branch.dart';
import 'public_branch_choice.dart';
import 'public_doctor.dart';
import 'public_free_day.dart';
import 'public_other_doctor.dart';

part 'public_doctor_page.g.dart';

@JsonSerializable()
class PublicDoctorPage {
  const PublicDoctorPage({
    required this.address,
    required this.branch,
    required this.branches,
    required this.clinicName,
    required this.days,
    required this.doctor,
    required this.next,
    required this.others,
    required this.phone,
  });

  factory PublicDoctorPage.fromJson(Map<String, Object?> json) =>
      _$PublicDoctorPageFromJson(json);

  final String address;
  @JsonKey(includeIfNull: true)
  final PublicBranch? branch;
  final List<PublicBranchChoice> branches;
  final String clinicName;
  final List<PublicFreeDay> days;
  final PublicDoctor doctor;
  @JsonKey(includeIfNull: true)
  final NextFree? next;
  final List<PublicOtherDoctor> others;
  @JsonKey(includeIfNull: true)
  final String? phone;

  Map<String, Object?> toJson() => _$PublicDoctorPageToJson(this);
}
