// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_diagnosis_kind.dart';

part 'dental_diagnosis_item.g.dart';

@JsonSerializable()
class DentalDiagnosisItem {
  const DentalDiagnosisItem({
    required this.code,
    required this.kind,
    required this.nameAr,
    required this.nameEn,
  });

  factory DentalDiagnosisItem.fromJson(Map<String, Object?> json) =>
      _$DentalDiagnosisItemFromJson(json);

  final String code;
  final ToothDiagnosisKind kind;
  final String nameAr;
  final String nameEn;

  Map<String, Object?> toJson() => _$DentalDiagnosisItemToJson(this);
}
