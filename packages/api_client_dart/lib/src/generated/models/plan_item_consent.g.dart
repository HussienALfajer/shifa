// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_item_consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanItemConsent _$PlanItemConsentFromJson(Map<String, dynamic> json) =>
    PlanItemConsent(
      onValue: json['on'] as String?,
      word: $enumDecode(_$ConsentWordEnumMap, json['word']),
    );

Map<String, dynamic> _$PlanItemConsentToJson(PlanItemConsent instance) =>
    <String, dynamic>{'on': instance.onValue, 'word': instance.word};

const _$ConsentWordEnumMap = {
  ConsentWord.signed: 'signed',
  ConsentWord.none: 'none',
  ConsentWord.refused: 'refused',
  ConsentWord.withdrawn: 'withdrawn',
  ConsentWord.old: 'old',
};
