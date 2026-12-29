// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_item.dart';

part 'dental_favourites_input.g.dart';

@JsonSerializable()
class DentalFavouritesInput {
  const DentalFavouritesInput({required this.adult, required this.child});

  factory DentalFavouritesInput.fromJson(Map<String, Object?> json) =>
      _$DentalFavouritesInputFromJson(json);

  final List<ToothItem> adult;
  final List<ToothItem> child;

  Map<String, Object?> toJson() => _$DentalFavouritesInputToJson(this);
}
