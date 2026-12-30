// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_kind_texts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentKindTexts _$ConsentKindTextsFromJson(Map<String, dynamic> json) =>
    ConsentKindTexts(
      kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
      revision: (json['revision'] as num).toInt(),
      shifa: json['shifa'] == null
          ? null
          : ConsentWords.fromJson(json['shifa'] as Map<String, dynamic>),
      versions: (json['versions'] as List<dynamic>)
          .map((e) => ClinicConsentText.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ConsentKindTextsToJson(ConsentKindTexts instance) =>
    <String, dynamic>{
      'kind': instance.kind,
      'revision': instance.revision,
      'shifa': instance.shifa,
      'versions': instance.versions,
    };

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};
