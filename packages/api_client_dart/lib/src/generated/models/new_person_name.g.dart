// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'new_person_name.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewPersonName _$NewPersonNameFromJson(Map<String, dynamic> json) =>
    NewPersonName(
      family: json['family'] as String,
      father: json['father'] as String?,
      given: json['given'] as String,
    );

Map<String, dynamic> _$NewPersonNameToJson(NewPersonName instance) =>
    <String, dynamic>{
      'family': instance.family,
      'father': instance.father,
      'given': instance.given,
    };
