// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_marks.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothMarks _$ToothMarksFromJson(Map<String, dynamic> json) => ToothMarks(
  bridge: $enumDecodeNullable(_$MouthBridgeEnumMap, json['bridge']),
  canal: json['canal'] as bool,
  canalPlan: json['canalPlan'] as bool,
  caries: (json['caries'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
      .toList(),
  crown: json['crown'] as bool,
  crownPlan: json['crownPlan'] as bool,
  fill: (json['fill'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
      .toList(),
  gone: $enumDecodeNullable(_$MouthGapEnumMap, json['gone']),
  implant: json['implant'] as bool,
  implantPlan: json['implantPlan'] as bool,
  out: json['out'] as bool,
  planFill: (json['planFill'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
      .toList(),
  pontic: json['pontic'] as bool,
);

Map<String, dynamic> _$ToothMarksToJson(ToothMarks instance) =>
    <String, dynamic>{
      'bridge': instance.bridge,
      'canal': instance.canal,
      'canalPlan': instance.canalPlan,
      'caries': instance.caries,
      'crown': instance.crown,
      'crownPlan': instance.crownPlan,
      'fill': instance.fill,
      'gone': instance.gone,
      'implant': instance.implant,
      'implantPlan': instance.implantPlan,
      'out': instance.out,
      'planFill': instance.planFill,
      'pontic': instance.pontic,
    };

const _$MouthBridgeEnumMap = {
  MouthBridge.existing: 'existing',
  MouthBridge.planned: 'planned',
};

const _$ToothSurfaceEnumMap = {
  ToothSurface.m: 'M',
  ToothSurface.o: 'O',
  ToothSurface.d: 'D',
  ToothSurface.b: 'B',
  ToothSurface.l: 'L',
  ToothSurface.v: 'V',
};

const _$MouthGapEnumMap = {
  MouthGap.missing: 'missing',
  MouthGap.extracted: 'extracted',
};
