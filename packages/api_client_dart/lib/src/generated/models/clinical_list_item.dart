// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_consent.dart';
import 'clinical_list_drug.dart';
import 'clinical_list_rx_line.dart';
import 'tooth_diagnosis_kind.dart';

part 'clinical_list_item.g.dart';

@JsonSerializable()
class ClinicalListItem {
  const ClinicalListItem({
    required this.code,
    required this.high,
    required this.lateral,
    required this.low,
    required this.nameAr,
    required this.nameEn,
    this.consent,
    this.diagnosisKind,
    this.drug,
    this.lines,
  });

  factory ClinicalListItem.fromJson(Map<String, Object?> json) =>
      _$ClinicalListItemFromJson(json);

  final String code;
  @JsonKey(includeIfNull: false)
  final ClinicalListConsent? consent;
  @JsonKey(includeIfNull: false)
  final ToothDiagnosisKind? diagnosisKind;
  @JsonKey(includeIfNull: false)
  final ClinicalListDrug? drug;
  @JsonKey(includeIfNull: true)
  final String? high;
  @JsonKey(includeIfNull: true)
  final bool? lateral;
  @JsonKey(includeIfNull: false)
  final List<ClinicalListRxLine>? lines;
  @JsonKey(includeIfNull: true)
  final String? low;
  @JsonKey(includeIfNull: true)
  final String? nameAr;
  @JsonKey(includeIfNull: true)
  final String? nameEn;

  Map<String, Object?> toJson() => _$ClinicalListItemToJson(this);
}
