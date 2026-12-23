// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug_form.dart';

part 'add_clinic_drug_request.g.dart';

@JsonSerializable()
class AddClinicDrugRequest {
  const AddClinicDrugRequest({
    required this.commandId,
    required this.form,
    required this.group,
    required this.name,
    required this.strength,
    required this.tradeName,
  });

  factory AddClinicDrugRequest.fromJson(Map<String, Object?> json) =>
      _$AddClinicDrugRequestFromJson(json);

  final String commandId;
  final DrugForm form;
  @JsonKey(includeIfNull: true)
  final String? group;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? strength;
  @JsonKey(includeIfNull: true)
  final String? tradeName;

  Map<String, Object?> toJson() => _$AddClinicDrugRequestToJson(this);
}
