// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'next_free.dart';

part 'public_doctor_branch.g.dart';

@JsonSerializable()
class PublicDoctorBranch {
  const PublicDoctorBranch({required this.next, required this.slug});

  factory PublicDoctorBranch.fromJson(Map<String, Object?> json) =>
      _$PublicDoctorBranchFromJson(json);

  @JsonKey(includeIfNull: true)
  final NextFree? next;
  final String slug;

  Map<String, Object?> toJson() => _$PublicDoctorBranchToJson(this);
}
