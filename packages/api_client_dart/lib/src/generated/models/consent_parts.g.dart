// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_parts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentParts _$ConsentPartsFromJson(Map<String, dynamic> json) => ConsentParts(
  alternatives: json['alternatives'] as String,
  benefits: json['benefits'] as String,
  risks: json['risks'] as String,
  what: json['what'] as String,
  without: json['without'] as String,
);

Map<String, dynamic> _$ConsentPartsToJson(ConsentParts instance) =>
    <String, dynamic>{
      'alternatives': instance.alternatives,
      'benefits': instance.benefits,
      'risks': instance.risks,
      'what': instance.what,
      'without': instance.without,
    };
