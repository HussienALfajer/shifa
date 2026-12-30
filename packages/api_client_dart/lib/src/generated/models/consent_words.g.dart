// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_words.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentWords _$ConsentWordsFromJson(Map<String, dynamic> json) => ConsentWords(
  parts: ConsentParts.fromJson(json['parts'] as Map<String, dynamic>),
  source: $enumDecode(_$ConsentTextSourceEnumMap, json['source']),
  statement: json['statement'] as String,
  title: json['title'] as String,
  version: json['version'] as String,
);

Map<String, dynamic> _$ConsentWordsToJson(ConsentWords instance) =>
    <String, dynamic>{
      'parts': instance.parts,
      'source': instance.source,
      'statement': instance.statement,
      'title': instance.title,
      'version': instance.version,
    };

const _$ConsentTextSourceEnumMap = {
  ConsentTextSource.clinic: 'clinic',
  ConsentTextSource.shifa: 'shifa',
};
