// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_treatment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentTreatment _$ConsentTreatmentFromJson(Map<String, dynamic> json) =>
    ConsentTreatment(
      area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
      name: json['name'] as String,
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
    );

Map<String, dynamic> _$ConsentTreatmentToJson(ConsentTreatment instance) =>
    <String, dynamic>{
      'area': instance.area,
      'name': instance.name,
      'teeth': instance.teeth,
    };

const _$MouthAreaEnumMap = {
  MouthArea.mouth: 'mouth',
  MouthArea.upper: 'upper',
  MouthArea.lower: 'lower',
  MouthArea.q1: 'q1',
  MouthArea.q2: 'q2',
  MouthArea.q3: 'q3',
  MouthArea.q4: 'q4',
};
