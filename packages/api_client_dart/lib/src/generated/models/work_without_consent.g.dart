// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'work_without_consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WorkWithoutConsent _$WorkWithoutConsentFromJson(Map<String, dynamic> json) =>
    WorkWithoutConsent(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      onValue: json['on'] as String?,
      recordIds: (json['recordIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      wentOn: json['wentOn'] as bool,
      word: $enumDecode(_$ConsentStandingEnumMap, json['word']),
    );

Map<String, dynamic> _$WorkWithoutConsentToJson(WorkWithoutConsent instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'on': instance.onValue,
      'recordIds': instance.recordIds,
      'wentOn': instance.wentOn,
      'word': instance.word,
    };

const _$ConsentStandingEnumMap = {
  ConsentStanding.none: 'none',
  ConsentStanding.refused: 'refused',
  ConsentStanding.withdrawn: 'withdrawn',
  ConsentStanding.old: 'old',
};
