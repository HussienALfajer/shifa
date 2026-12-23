// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_group.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListGroup _$ClinicalListGroupFromJson(Map<String, dynamic> json) =>
    ClinicalListGroup(
      count: (json['count'] as num).toInt(),
      key: json['key'] as String,
      nameAr: json['nameAr'] as String,
    );

Map<String, dynamic> _$ClinicalListGroupToJson(ClinicalListGroup instance) =>
    <String, dynamic>{
      'count': instance.count,
      'key': instance.key,
      'nameAr': instance.nameAr,
    };
