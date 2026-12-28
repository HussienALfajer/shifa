// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dentition_values.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DentitionValues _$DentitionValuesFromJson(Map<String, dynamic> json) =>
    DentitionValues(
      dentition: $enumDecode(_$DentitionEnumMap, json['dentition']),
      milkTeeth: (json['milkTeeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
    );

Map<String, dynamic> _$DentitionValuesToJson(DentitionValues instance) =>
    <String, dynamic>{
      'dentition': instance.dentition,
      'milkTeeth': instance.milkTeeth,
    };

const _$DentitionEnumMap = {
  Dentition.primary: 'primary',
  Dentition.mixed: 'mixed',
  Dentition.permanent: 'permanent',
};
