// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_parts_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentPartsInput _$ConsentPartsInputFromJson(Map<String, dynamic> json) =>
    ConsentPartsInput(
      alternatives: json['alternatives'] as String,
      benefits: json['benefits'] as String,
      risks: json['risks'] as String,
      what: json['what'] as String,
      without: json['without'] as String,
    );

Map<String, dynamic> _$ConsentPartsInputToJson(ConsentPartsInput instance) =>
    <String, dynamic>{
      'alternatives': instance.alternatives,
      'benefits': instance.benefits,
      'risks': instance.risks,
      'what': instance.what,
      'without': instance.without,
    };
