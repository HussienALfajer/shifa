// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_version.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothVersion _$ToothVersionFromJson(Map<String, dynamic> json) => ToothVersion(
  tooth: json['tooth'],
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$ToothVersionToJson(ToothVersion instance) =>
    <String, dynamic>{'tooth': ?instance.tooth, 'version': instance.version};
