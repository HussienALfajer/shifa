// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dental_diagnosis_item.dart';

part 'dental_diagnosis_list.g.dart';

@JsonSerializable()
class DentalDiagnosisList {
  const DentalDiagnosisList({required this.items, required this.version});

  factory DentalDiagnosisList.fromJson(Map<String, Object?> json) =>
      _$DentalDiagnosisListFromJson(json);

  final List<DentalDiagnosisItem> items;
  final String version;

  Map<String, Object?> toJson() => _$DentalDiagnosisListToJson(this);
}
