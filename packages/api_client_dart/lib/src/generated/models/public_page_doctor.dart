// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'fee_choice.dart';
import 'hidden_parts.dart';
import 'listing.dart';
import 'medical_specialty.dart';
import 'public_page_branch_ref.dart';

part 'public_page_doctor.g.dart';

@JsonSerializable()
class PublicPageDoctor {
  const PublicPageDoctor({
    required this.branches,
    required this.fee,
    required this.hasPhoto,
    required this.hidden,
    required this.listing,
    required this.memberId,
    required this.name,
    required this.slug,
    required this.specialty,
    required this.text,
  });

  factory PublicPageDoctor.fromJson(Map<String, Object?> json) =>
      _$PublicPageDoctorFromJson(json);

  final List<PublicPageBranchRef> branches;
  final FeeChoice fee;
  final bool hasPhoto;
  final HiddenParts hidden;
  final Listing listing;
  final String memberId;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? slug;
  @JsonKey(includeIfNull: true)
  final MedicalSpecialty? specialty;
  @JsonKey(includeIfNull: true)
  final String? text;

  Map<String, Object?> toJson() => _$PublicPageDoctorToJson(this);
}
