// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'person_name.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PersonName _$PersonNameFromJson(Map<String, dynamic> json) => PersonName(
  family: json['family'] as String,
  father: json['father'] as String?,
  given: json['given'] as String,
);

Map<String, dynamic> _$PersonNameToJson(PersonName instance) =>
    <String, dynamic>{
      'family': instance.family,
      'father': instance.father,
      'given': instance.given,
    };
