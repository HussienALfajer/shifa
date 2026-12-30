// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'age_band.dart';
import 'clinical_age.dart';
import 'merged_into.dart';
import 'overdue_amount.dart';
import 'sex.dart';

part 'patient_head.g.dart';

@JsonSerializable()
class PatientHead {
  const PatientHead({
    required this.age,
    required this.ageBand,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.mergedInto,
    required this.sex,
    this.overdue,
  });

  factory PatientHead.fromJson(Map<String, Object?> json) =>
      _$PatientHeadFromJson(json);

  final ClinicalAge age;
  final AgeBand ageBand;
  final String displayName;
  final int fileNumber;
  final String id;
  @JsonKey(includeIfNull: true)
  final MergedInto? mergedInto;
  @JsonKey(includeIfNull: false)
  final List<OverdueAmount>? overdue;
  final Sex sex;

  Map<String, Object?> toJson() => _$PatientHeadToJson(this);
}
