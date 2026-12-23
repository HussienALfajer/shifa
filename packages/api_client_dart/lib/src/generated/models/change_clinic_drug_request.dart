// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_drug_state.dart';
import 'drug_form.dart';

part 'change_clinic_drug_request.g.dart';

@JsonSerializable()
class ChangeClinicDrugRequest {
  const ChangeClinicDrugRequest({
    required this.expectVersion,
    this.form,
    this.group,
    this.name,
    this.state,
    this.strength,
    this.tradeName,
  });

  factory ChangeClinicDrugRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeClinicDrugRequestFromJson(json);

  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final DrugForm? form;
  @JsonKey(includeIfNull: false)
  final String? group;
  @JsonKey(includeIfNull: false)
  final String? name;
  @JsonKey(includeIfNull: false)
  final ClinicDrugState? state;
  @JsonKey(includeIfNull: false)
  final String? strength;
  @JsonKey(includeIfNull: false)
  final String? tradeName;

  Map<String, Object?> toJson() => _$ChangeClinicDrugRequestToJson(this);
}
