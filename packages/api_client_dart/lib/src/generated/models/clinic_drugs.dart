// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_drug.dart';
import 'clinic_drug_counts.dart';

part 'clinic_drugs.g.dart';

@JsonSerializable()
class ClinicDrugs {
  const ClinicDrugs({
    required this.counts,
    required this.items,
    required this.next,
  });

  factory ClinicDrugs.fromJson(Map<String, Object?> json) =>
      _$ClinicDrugsFromJson(json);

  final ClinicDrugCounts counts;
  final List<ClinicDrug> items;
  @JsonKey(includeIfNull: true)
  final String? next;

  Map<String, Object?> toJson() => _$ClinicDrugsToJson(this);
}
