// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_places.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicPlaces _$PublicPlacesFromJson(Map<String, dynamic> json) => PublicPlaces(
  cities: (json['cities'] as List<dynamic>)
      .map((e) => PublicCity.fromJson(e as Map<String, dynamic>))
      .toList(),
  specialties: (json['specialties'] as List<dynamic>)
      .map((e) => $enumDecode(_$MedicalSpecialtyEnumMap, e))
      .toList(),
);

Map<String, dynamic> _$PublicPlacesToJson(PublicPlaces instance) =>
    <String, dynamic>{
      'cities': instance.cities,
      'specialties': instance.specialties,
    };

const _$MedicalSpecialtyEnumMap = {
  MedicalSpecialty.general: 'general',
  MedicalSpecialty.dental: 'dental',
  MedicalSpecialty.orthopedics: 'orthopedics',
};
