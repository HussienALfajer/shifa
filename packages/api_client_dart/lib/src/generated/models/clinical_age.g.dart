// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_age.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalAge _$ClinicalAgeFromJson(Map<String, dynamic> json) => ClinicalAge(
  estimated: json['estimated'] as bool,
  months: (json['months'] as num?)?.toInt(),
  years: (json['years'] as num).toInt(),
);

Map<String, dynamic> _$ClinicalAgeToJson(ClinicalAge instance) =>
    <String, dynamic>{
      'estimated': instance.estimated,
      'months': instance.months,
      'years': instance.years,
    };
