// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_item.dart';

part 'dental_favourites.g.dart';

@JsonSerializable()
class DentalFavourites {
  const DentalFavourites({required this.adult, required this.child});

  factory DentalFavourites.fromJson(Map<String, Object?> json) =>
      _$DentalFavouritesFromJson(json);

  final List<ToothItem> adult;
  final List<ToothItem> child;

  Map<String, Object?> toJson() => _$DentalFavouritesToJson(this);
}
