// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'same_licence.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SameLicence _$SameLicenceFromJson(Map<String, dynamic> json) => SameLicence(
  clinic: json['clinic'] as String?,
  id: json['id'] as String,
  name: json['name'] as String,
  since: DateTime.parse(json['since'] as String),
);

Map<String, dynamic> _$SameLicenceToJson(SameLicence instance) =>
    <String, dynamic>{
      'clinic': instance.clinic,
      'id': instance.id,
      'name': instance.name,
      'since': instance.since.toIso8601String(),
    };
