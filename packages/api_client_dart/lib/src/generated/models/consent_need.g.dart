// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_need.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentNeed _$ConsentNeedFromJson(Map<String, dynamic> json) => ConsentNeed(
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  consentId: json['consentId'] as String?,
  kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
  name: json['name'] as String,
  onValue: json['on'] as String?,
  planItemId: json['planItemId'] as String?,
  planName: json['planName'] as String?,
  recordIds: (json['recordIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
  word: $enumDecode(_$ConsentWordEnumMap, json['word']),
);

Map<String, dynamic> _$ConsentNeedToJson(ConsentNeed instance) =>
    <String, dynamic>{
      'area': instance.area,
      'consentId': instance.consentId,
      'kind': instance.kind,
      'name': instance.name,
      'on': instance.onValue,
      'planItemId': instance.planItemId,
      'planName': instance.planName,
      'recordIds': instance.recordIds,
      'teeth': instance.teeth,
      'word': instance.word,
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

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};

const _$ConsentWordEnumMap = {
  ConsentWord.signed: 'signed',
  ConsentWord.none: 'none',
  ConsentWord.refused: 'refused',
  ConsentWord.withdrawn: 'withdrawn',
  ConsentWord.old: 'old',
};
