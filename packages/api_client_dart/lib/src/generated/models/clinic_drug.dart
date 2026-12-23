// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_drug_action.dart';
import 'drug.dart';

part 'clinic_drug.g.dart';

@JsonSerializable()
class ClinicDrug {
  const ClinicDrug({
    required this.addedByName,
    required this.allowed,
    required this.drug,
    required this.useCount,
    required this.version,
  });

  factory ClinicDrug.fromJson(Map<String, Object?> json) =>
      _$ClinicDrugFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? addedByName;
  final List<ClinicDrugAction> allowed;
  final Drug drug;
  final int useCount;
  final int version;

  Map<String, Object?> toJson() => _$ClinicDrugToJson(this);
}
