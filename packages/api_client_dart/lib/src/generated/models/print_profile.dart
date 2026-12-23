// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'doctor_title.dart';
import 'licence_kind.dart';
import 'signing_choice.dart';
import 'signing_image.dart';

part 'print_profile.g.dart';

@JsonSerializable()
class PrintProfile {
  const PrintProfile({
    required this.defaultSigning,
    required this.licence,
    required this.licenceKind,
    required this.name,
    required this.signature,
    required this.specialty,
    required this.stamp,
    required this.title,
    required this.version,
  });

  factory PrintProfile.fromJson(Map<String, Object?> json) =>
      _$PrintProfileFromJson(json);

  final SigningChoice defaultSigning;
  @JsonKey(includeIfNull: true)
  final String? licence;
  final LicenceKind licenceKind;
  final String name;
  @JsonKey(includeIfNull: true)
  final SigningImage? signature;
  @JsonKey(includeIfNull: true)
  final String? specialty;
  @JsonKey(includeIfNull: true)
  final SigningImage? stamp;
  final DoctorTitle title;
  final int version;

  Map<String, Object?> toJson() => _$PrintProfileToJson(this);
}
