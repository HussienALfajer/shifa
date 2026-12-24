// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'geo_pin.g.dart';

@JsonSerializable()
class GeoPin {
  const GeoPin({required this.lat, required this.lng});

  factory GeoPin.fromJson(Map<String, Object?> json) => _$GeoPinFromJson(json);

  final num lat;
  final num lng;

  Map<String, Object?> toJson() => _$GeoPinToJson(this);
}
