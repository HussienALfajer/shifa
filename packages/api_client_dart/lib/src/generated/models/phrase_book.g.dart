// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phrase_book.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhraseBook _$PhraseBookFromJson(Map<String, dynamic> json) => PhraseBook(
  listVersion: json['listVersion'] as String?,
  sections: (json['sections'] as List<dynamic>)
      .map((e) => PhraseSection.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PhraseBookToJson(PhraseBook instance) =>
    <String, dynamic>{
      'listVersion': instance.listVersion,
      'sections': instance.sections,
    };
