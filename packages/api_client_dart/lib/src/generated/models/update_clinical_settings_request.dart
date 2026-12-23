// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_range_input.dart';

part 'update_clinical_settings_request.g.dart';

@JsonSerializable()
class UpdateClinicalSettingsRequest {
  const UpdateClinicalSettingsRequest({
    required this.clinicId,
    required this.expectVersion,
    this.ranges,
    this.unsignedAfterHours,
  });

  factory UpdateClinicalSettingsRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateClinicalSettingsRequestFromJson(json);

  final String clinicId;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final List<ClinicalRangeInput>? ranges;
  @JsonKey(includeIfNull: false)
  final int? unsignedAfterHours;

  Map<String, Object?> toJson() => _$UpdateClinicalSettingsRequestToJson(this);
}
