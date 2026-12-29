// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_treatment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperTreatment _$PaperTreatmentFromJson(Map<String, dynamic> json) =>
    PaperTreatment(
      accepted: json['accepted'] as bool,
      area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
      choice: json['choice'] == null
          ? null
          : PlanChoice.fromJson(json['choice'] as Map<String, dynamic>),
      count: (json['count'] as num).toInt(),
      discount: Money.fromJson(json['discount'] as Map<String, dynamic>),
      name: json['name'] as String,
      net: Money.fromJson(json['net'] as Map<String, dynamic>),
      per: $enumDecode(_$TreatmentPerEnumMap, json['per']),
      phase: (json['phase'] as num).toInt(),
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
      unitPrice: Money.fromJson(json['unitPrice'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PaperTreatmentToJson(PaperTreatment instance) =>
    <String, dynamic>{
      'accepted': instance.accepted,
      'area': instance.area,
      'choice': instance.choice,
      'count': instance.count,
      'discount': instance.discount,
      'name': instance.name,
      'net': instance.net,
      'per': instance.per,
      'phase': instance.phase,
      'teeth': instance.teeth,
      'unitPrice': instance.unitPrice,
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

const _$TreatmentPerEnumMap = {
  TreatmentPer.tooth: 'tooth',
  TreatmentPer.unit: 'unit',
  TreatmentPer.quadrant: 'quadrant',
  TreatmentPer.arch: 'arch',
  TreatmentPer.mouth: 'mouth',
  TreatmentPer.visit: 'visit',
};
