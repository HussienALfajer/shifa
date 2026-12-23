// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_drug_state.dart';

part 'existing_drug.g.dart';

@JsonSerializable()
class ExistingDrug {
  const ExistingDrug({required this.id, required this.state});

  factory ExistingDrug.fromJson(Map<String, Object?> json) =>
      _$ExistingDrugFromJson(json);

  final String id;
  final ClinicDrugState state;

  Map<String, Object?> toJson() => _$ExistingDrugToJson(this);
}
