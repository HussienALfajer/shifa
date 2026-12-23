// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListItem _$ClinicalListItemFromJson(Map<String, dynamic> json) =>
    ClinicalListItem(
      code: json['code'] as String,
      high: json['high'] as String?,
      lateral: json['lateral'] as bool?,
      low: json['low'] as String?,
      nameAr: json['nameAr'] as String?,
      nameEn: json['nameEn'] as String?,
    );

Map<String, dynamic> _$ClinicalListItemToJson(ClinicalListItem instance) =>
    <String, dynamic>{
      'code': instance.code,
      'high': instance.high,
      'lateral': instance.lateral,
      'low': instance.low,
      'nameAr': instance.nameAr,
      'nameEn': instance.nameEn,
    };
