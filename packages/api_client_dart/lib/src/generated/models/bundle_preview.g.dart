// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundlePreview _$BundlePreviewFromJson(
  Map<String, dynamic> json,
) => BundlePreview(
  advice: json['advice'] == null
      ? null
      : BundlePreviewAdvice.fromJson(json['advice'] as Map<String, dynamic>),
  bundleId: json['bundleId'] as String,
  bundleVersion: (json['bundleVersion'] as num).toInt(),
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => BundlePreviewDiagnosis.fromJson(e as Map<String, dynamic>))
      .toList(),
  followUp: json['followUp'] == null
      ? null
      : BundlePreviewFollowUp.fromJson(
          json['followUp'] as Map<String, dynamic>,
        ),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => BundlePreviewLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  linesLeft: (json['linesLeft'] as num).toInt(),
  name: json['name'] as String,
  prescription: json['prescription'] == null
      ? null
      : PrescriptionDraft.fromJson(
          json['prescription'] as Map<String, dynamic>,
        ),
  visitVersion: (json['visitVersion'] as num).toInt(),
);

Map<String, dynamic> _$BundlePreviewToJson(BundlePreview instance) =>
    <String, dynamic>{
      'advice': instance.advice,
      'bundleId': instance.bundleId,
      'bundleVersion': instance.bundleVersion,
      'diagnoses': instance.diagnoses,
      'followUp': instance.followUp,
      'lines': instance.lines,
      'linesLeft': instance.linesLeft,
      'name': instance.name,
      'prescription': instance.prescription,
      'visitVersion': instance.visitVersion,
    };
