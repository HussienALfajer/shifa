// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'geo_pin.dart';

part 'place_details.g.dart';

@JsonSerializable()
class PlaceDetails {
  const PlaceDetails({
    required this.address,
    required this.landmark,
    required this.pin,
  });

  factory PlaceDetails.fromJson(Map<String, Object?> json) =>
      _$PlaceDetailsFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  @JsonKey(includeIfNull: true)
  final String? landmark;
  @JsonKey(includeIfNull: true)
  final GeoPin? pin;

  Map<String, Object?> toJson() => _$PlaceDetailsToJson(this);
}
