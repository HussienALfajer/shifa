// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_city.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicCity _$PublicCityFromJson(Map<String, dynamic> json) => PublicCity(
  areas: (json['areas'] as List<dynamic>)
      .map((e) => PublicArea.fromJson(e as Map<String, dynamic>))
      .toList(),
  id: json['id'] as String,
  name: json['name'] as String,
);

Map<String, dynamic> _$PublicCityToJson(PublicCity instance) =>
    <String, dynamic>{
      'areas': instance.areas,
      'id': instance.id,
      'name': instance.name,
    };
