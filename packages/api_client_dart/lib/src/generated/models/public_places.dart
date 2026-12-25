// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';
import 'public_city.dart';

part 'public_places.g.dart';

@JsonSerializable()
class PublicPlaces {
  const PublicPlaces({required this.cities, required this.specialties});

  factory PublicPlaces.fromJson(Map<String, Object?> json) =>
      _$PublicPlacesFromJson(json);

  final List<PublicCity> cities;
  final List<MedicalSpecialty> specialties;

  Map<String, Object?> toJson() => _$PublicPlacesToJson(this);
}
