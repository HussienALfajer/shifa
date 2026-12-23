// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'doctor_title.dart';
import 'licence_kind.dart';
import 'signing_choice.dart';
import 'signing_image.dart';

part 'save_print_profile_request.g.dart';

@JsonSerializable()
class SavePrintProfileRequest {
  const SavePrintProfileRequest({
    required this.defaultSigning,
    required this.expectVersion,
    required this.licence,
    required this.licenceKind,
    required this.specialty,
    required this.title,
    this.signature,
    this.stamp,
  });

  factory SavePrintProfileRequest.fromJson(Map<String, Object?> json) =>
      _$SavePrintProfileRequestFromJson(json);

  final SigningChoice defaultSigning;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final String? licence;
  final LicenceKind licenceKind;
  @JsonKey(includeIfNull: false)
  final SigningImage? signature;
  final String specialty;
  @JsonKey(includeIfNull: false)
  final SigningImage? stamp;
  final DoctorTitle title;

  Map<String, Object?> toJson() => _$SavePrintProfileRequestToJson(this);
}
