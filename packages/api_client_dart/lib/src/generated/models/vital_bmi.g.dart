// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_bmi.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalBmi _$VitalBmiFromJson(Map<String, dynamic> json) => VitalBmi(
  category: $enumDecodeNullable(_$BmiCategoryEnumMap, json['category']),
  formulaVersion: (json['formulaVersion'] as num).toInt(),
  value: json['value'] as String,
);

Map<String, dynamic> _$VitalBmiToJson(VitalBmi instance) => <String, dynamic>{
  'category': instance.category,
  'formulaVersion': instance.formulaVersion,
  'value': instance.value,
};

const _$BmiCategoryEnumMap = {
  BmiCategory.underweight: 'underweight',
  BmiCategory.normal: 'normal',
  BmiCategory.overweight: 'overweight',
  BmiCategory.obese: 'obese',
};
