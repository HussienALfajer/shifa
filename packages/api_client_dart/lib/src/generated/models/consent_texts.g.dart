// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_texts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentTexts _$ConsentTextsFromJson(Map<String, dynamic> json) => ConsentTexts(
  kinds: (json['kinds'] as List<dynamic>)
      .map((e) => ConsentKindTexts.fromJson(e as Map<String, dynamic>))
      .toList(),
  mayWrite: json['mayWrite'] as bool,
);

Map<String, dynamic> _$ConsentTextsToJson(ConsentTexts instance) =>
    <String, dynamic>{'kinds': instance.kinds, 'mayWrite': instance.mayWrite};
