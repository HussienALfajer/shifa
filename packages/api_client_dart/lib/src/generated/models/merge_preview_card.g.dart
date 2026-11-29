// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merge_preview_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MergePreviewCard _$MergePreviewCardFromJson(Map<String, dynamic> json) =>
    MergePreviewCard(
      birthDate: json['birthDate'] as String,
      birthDateEstimated: json['birthDateEstimated'] as bool,
      branchName: json['branchName'] as String?,
      contactPhone: json['contactPhone'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      readCount: (json['readCount'] as num).toInt(),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
      state: $enumDecode(_$PatientStateEnumMap, json['state']),
    );

Map<String, dynamic> _$MergePreviewCardToJson(MergePreviewCard instance) =>
    <String, dynamic>{
      'birthDate': instance.birthDate,
      'birthDateEstimated': instance.birthDateEstimated,
      'branchName': instance.branchName,
      'contactPhone': instance.contactPhone,
      'createdAt': instance.createdAt.toIso8601String(),
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
      'readCount': instance.readCount,
      'sex': instance.sex,
      'state': instance.state,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};

const _$PatientStateEnumMap = {
  PatientState.active: 'active',
  PatientState.archived: 'archived',
  PatientState.merged: 'merged',
};
