// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_merge_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientMergePreview _$PatientMergePreviewFromJson(Map<String, dynamic> json) =>
    PatientMergePreview(
      clinicalCounts: MergeClinicalCounts.fromJson(
        json['clinicalCounts'] as Map<String, dynamic>,
      ),
      differences: (json['differences'] as List<dynamic>)
          .map((e) => MergeDifference.fromJson(e as Map<String, dynamic>))
          .toList(),
      doctorsJoined: (json['doctorsJoined'] as List<dynamic>)
          .map((e) => MergeJoinedDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      expectedUpdatedAt: MergeStamps.fromJson(
        json['expectedUpdatedAt'] as Map<String, dynamic>,
      ),
      familyPhone: json['familyPhone'] as String,
      fieldsDropped: (json['fieldsDropped'] as List<dynamic>)
          .map((e) => MergeDroppedField.fromJson(e as Map<String, dynamic>))
          .toList(),
      fieldsDroppedHidden: (json['fieldsDroppedHidden'] as num).toInt(),
      fieldsFilled: (json['fieldsFilled'] as List<dynamic>)
          .map((e) => MergeFilledField.fromJson(e as Map<String, dynamic>))
          .toList(),
      keep: MergePreviewCard.fromJson(json['keep'] as Map<String, dynamic>),
      other: MergePreviewCard.fromJson(json['other'] as Map<String, dynamic>),
      sameCount: (json['sameCount'] as num).toInt(),
    );

Map<String, dynamic> _$PatientMergePreviewToJson(
  PatientMergePreview instance,
) => <String, dynamic>{
  'clinicalCounts': instance.clinicalCounts,
  'differences': instance.differences,
  'doctorsJoined': instance.doctorsJoined,
  'expectedUpdatedAt': instance.expectedUpdatedAt,
  'familyPhone': instance.familyPhone,
  'fieldsDropped': instance.fieldsDropped,
  'fieldsDroppedHidden': instance.fieldsDroppedHidden,
  'fieldsFilled': instance.fieldsFilled,
  'keep': instance.keep,
  'other': instance.other,
  'sameCount': instance.sameCount,
};
