// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_part.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothPart _$ToothPartFromJson(Map<String, dynamic> json) => ToothPart(
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  recordId: json['recordId'] as String,
  role: $enumDecodeNullable(_$BridgeRoleEnumMap, json['role']),
  tooth: (json['tooth'] as num?)?.toInt(),
  beside: json['beside'] as bool? ?? false,
);

Map<String, dynamic> _$ToothPartToJson(ToothPart instance) => <String, dynamic>{
  'area': instance.area,
  'beside': instance.beside,
  'recordId': instance.recordId,
  'role': instance.role,
  'tooth': instance.tooth,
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

const _$BridgeRoleEnumMap = {
  BridgeRole.abutment: 'abutment',
  BridgeRole.pontic: 'pontic',
  BridgeRole.cantilever: 'cantilever',
};
