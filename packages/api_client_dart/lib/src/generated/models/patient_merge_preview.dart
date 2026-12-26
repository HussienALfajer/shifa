// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'merge_clinical_counts.dart';
import 'merge_difference.dart';
import 'merge_dropped_field.dart';
import 'merge_filled_field.dart';
import 'merge_joined_doctor.dart';
import 'merge_preview_card.dart';
import 'merge_stamps.dart';

part 'patient_merge_preview.g.dart';

@JsonSerializable()
class PatientMergePreview {
  const PatientMergePreview({
    required this.clinicalCounts,
    required this.differences,
    required this.doctorsJoined,
    required this.expectedUpdatedAt,
    required this.familyPhone,
    required this.fieldsDropped,
    required this.fieldsDroppedHidden,
    required this.fieldsFilled,
    required this.keep,
    required this.other,
    required this.sameCount,
  });

  factory PatientMergePreview.fromJson(Map<String, Object?> json) =>
      _$PatientMergePreviewFromJson(json);

  final MergeClinicalCounts clinicalCounts;
  final List<MergeDifference> differences;
  final List<MergeJoinedDoctor> doctorsJoined;
  final MergeStamps expectedUpdatedAt;
  final String familyPhone;
  final List<MergeDroppedField> fieldsDropped;
  final int fieldsDroppedHidden;
  final List<MergeFilledField> fieldsFilled;
  final MergePreviewCard keep;
  final MergePreviewCard other;
  final int sameCount;

  Map<String, Object?> toJson() => _$PatientMergePreviewToJson(this);
}
