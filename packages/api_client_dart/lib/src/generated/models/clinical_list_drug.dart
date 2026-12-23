// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug_form.dart';
import 'drug_route.dart';

part 'clinical_list_drug.g.dart';

@JsonSerializable()
class ClinicalListDrug {
  const ClinicalListDrug({
    required this.form,
    required this.group,
    required this.groupNameAr,
    required this.route,
    required this.special,
    required this.strength,
    required this.tradeNames,
  });

  factory ClinicalListDrug.fromJson(Map<String, Object?> json) =>
      _$ClinicalListDrugFromJson(json);

  final DrugForm form;
  final String group;
  final String groupNameAr;
  final DrugRoute route;
  final bool special;
  final String strength;
  final List<String> tradeNames;

  Map<String, Object?> toJson() => _$ClinicalListDrugToJson(this);
}
