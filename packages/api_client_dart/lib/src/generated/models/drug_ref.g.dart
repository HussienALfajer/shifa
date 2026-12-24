// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'drug_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DrugRef _$DrugRefFromJson(Map<String, dynamic> json) => DrugRef(
  id: json['id'] as String,
  source: $enumDecode(_$DrugSourceEnumMap, json['source']),
);

Map<String, dynamic> _$DrugRefToJson(DrugRef instance) => <String, dynamic>{
  'id': instance.id,
  'source': instance.source,
};

const _$DrugSourceEnumMap = {
  DrugSource.platform: 'platform',
  DrugSource.clinic: 'clinic',
};
