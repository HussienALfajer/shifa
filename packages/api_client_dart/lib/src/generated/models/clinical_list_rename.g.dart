// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_rename.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListRename _$ClinicalListRenameFromJson(Map<String, dynamic> json) =>
    ClinicalListRename(
      after: ClinicalListItem.fromJson(json['after'] as Map<String, dynamic>),
      before: ClinicalListItem.fromJson(json['before'] as Map<String, dynamic>),
      code: json['code'] as String,
    );

Map<String, dynamic> _$ClinicalListRenameToJson(ClinicalListRename instance) =>
    <String, dynamic>{
      'after': instance.after,
      'before': instance.before,
      'code': instance.code,
    };
