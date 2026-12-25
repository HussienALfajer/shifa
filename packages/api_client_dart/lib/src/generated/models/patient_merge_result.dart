// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'chart_origin.dart';
import 'family_member.dart';
import 'online_blocked.dart';
import 'patient_allowed.dart';
import 'patient_branch.dart';
import 'patient_chart_field.dart';
import 'patient_merged_into.dart';
import 'patient_relation.dart';
import 'patient_state.dart';
import 'sex.dart';
import 'similar_chart.dart';
import 'treating_doctor.dart';

part 'patient_merge_result.g.dart';

@JsonSerializable()
class PatientMergeResult {
  const PatientMergeResult({
    required this.allowed,
    required this.archivedAt,
    required this.archivedByName,
    required this.birthDate,
    required this.birthDateEstimated,
    required this.contactPhone,
    required this.createdAt,
    required this.createdByName,
    required this.displayName,
    required this.family,
    required this.familyName,
    required this.fatherName,
    required this.fields,
    required this.fileNumber,
    required this.givenName,
    required this.id,
    required this.mergedFileNumbers,
    required this.mergedInto,
    required this.motherName,
    required this.noShowCount,
    required this.onlineBlocked,
    required this.origin,
    required this.previousFileNumber,
    required this.registeredBranch,
    required this.relation,
    required this.secondPhone,
    required this.sex,
    required this.state,
    required this.treatingDoctors,
    required this.updatedAt,
    required this.updatedByName,
    this.similar,
  });

  factory PatientMergeResult.fromJson(Map<String, Object?> json) =>
      _$PatientMergeResultFromJson(json);

  final PatientAllowed allowed;
  @JsonKey(includeIfNull: true)
  final DateTime? archivedAt;
  @JsonKey(includeIfNull: true)
  final String? archivedByName;
  final String birthDate;
  final bool birthDateEstimated;
  final String contactPhone;
  final DateTime createdAt;
  @JsonKey(includeIfNull: true)
  final String? createdByName;
  final String displayName;
  final List<FamilyMember> family;
  @JsonKey(includeIfNull: true)
  final String? familyName;
  @JsonKey(includeIfNull: true)
  final String? fatherName;
  final List<PatientChartField> fields;
  final int fileNumber;
  final String givenName;
  final String id;
  final List<int> mergedFileNumbers;
  @JsonKey(includeIfNull: true)
  final PatientMergedInto? mergedInto;
  @JsonKey(includeIfNull: true)
  final String? motherName;
  final int noShowCount;
  @JsonKey(includeIfNull: true)
  final OnlineBlocked? onlineBlocked;
  @JsonKey(includeIfNull: true)
  final ChartOrigin? origin;
  @JsonKey(includeIfNull: true)
  final String? previousFileNumber;
  @JsonKey(includeIfNull: true)
  final PatientBranch? registeredBranch;
  @JsonKey(includeIfNull: true)
  final PatientRelation? relation;
  @JsonKey(includeIfNull: true)
  final String? secondPhone;
  final Sex sex;
  @JsonKey(includeIfNull: false)
  final SimilarChart? similar;
  final PatientState state;
  final List<TreatingDoctor> treatingDoctors;
  final DateTime updatedAt;
  @JsonKey(includeIfNull: true)
  final String? updatedByName;

  Map<String, Object?> toJson() => _$PatientMergeResultToJson(this);
}
