// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_area.dart';

part 'public_city.g.dart';

@JsonSerializable()
class PublicCity {
  const PublicCity({required this.areas, required this.id, required this.name});

  factory PublicCity.fromJson(Map<String, Object?> json) =>
      _$PublicCityFromJson(json);

  final List<PublicArea> areas;
  final String id;
  final String name;

  Map<String, Object?> toJson() => _$PublicCityToJson(this);
}
