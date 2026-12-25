// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_self_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveSelfRequest _$SaveSelfRequestFromJson(Map<String, dynamic> json) =>
    SaveSelfRequest(
      birthDate: json['birthDate'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      name: NewPersonName.fromJson(json['name'] as Map<String, dynamic>),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$SaveSelfRequestToJson(SaveSelfRequest instance) =>
    <String, dynamic>{
      'birthDate': instance.birthDate,
      'expectVersion': instance.expectVersion,
      'name': instance.name,
      'sex': instance.sex,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
