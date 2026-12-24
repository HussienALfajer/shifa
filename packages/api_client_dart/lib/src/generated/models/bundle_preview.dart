// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_preview_advice.dart';
import 'bundle_preview_diagnosis.dart';
import 'bundle_preview_follow_up.dart';
import 'bundle_preview_line.dart';
import 'prescription_draft.dart';

part 'bundle_preview.g.dart';

@JsonSerializable()
class BundlePreview {
  const BundlePreview({
    required this.advice,
    required this.bundleId,
    required this.bundleVersion,
    required this.diagnoses,
    required this.followUp,
    required this.lines,
    required this.linesLeft,
    required this.name,
    required this.prescription,
    required this.visitVersion,
  });

  factory BundlePreview.fromJson(Map<String, Object?> json) =>
      _$BundlePreviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final BundlePreviewAdvice? advice;
  final String bundleId;
  final int bundleVersion;
  final List<BundlePreviewDiagnosis> diagnoses;
  @JsonKey(includeIfNull: true)
  final BundlePreviewFollowUp? followUp;
  final List<BundlePreviewLine> lines;
  final int linesLeft;
  final String name;
  @JsonKey(includeIfNull: true)
  final PrescriptionDraft? prescription;
  final int visitVersion;

  Map<String, Object?> toJson() => _$BundlePreviewToJson(this);
}
