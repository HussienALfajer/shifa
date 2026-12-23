// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vitals_context.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalsContext _$VitalsContextFromJson(Map<String, dynamic> json) =>
    VitalsContext(
      ageBand: $enumDecode(_$AgeBandEnumMap, json['ageBand']),
      bmiFormulaVersion: (json['bmiFormulaVersion'] as num).toInt(),
      limits: (json['limits'] as List<dynamic>)
          .map((e) => VitalLimit.fromJson(e as Map<String, dynamic>))
          .toList(),
      previous: (json['previous'] as List<dynamic>)
          .map((e) => VitalsPrevious.fromJson(e as Map<String, dynamic>))
          .toList(),
      ranges: (json['ranges'] as List<dynamic>)
          .map((e) => VitalContextRange.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$VitalsContextToJson(VitalsContext instance) =>
    <String, dynamic>{
      'ageBand': instance.ageBand,
      'bmiFormulaVersion': instance.bmiFormulaVersion,
      'limits': instance.limits,
      'previous': instance.previous,
      'ranges': instance.ranges,
    };

const _$AgeBandEnumMap = {
  AgeBand.infant: 'infant',
  AgeBand.child: 'child',
  AgeBand.adult: 'adult',
};
