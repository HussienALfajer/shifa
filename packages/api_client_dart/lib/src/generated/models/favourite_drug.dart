// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';
import 'drug.dart';

part 'favourite_drug.g.dart';

@JsonSerializable()
class FavouriteDrug {
  const FavouriteDrug({required this.dose, required this.drug});

  factory FavouriteDrug.fromJson(Map<String, Object?> json) =>
      _$FavouriteDrugFromJson(json);

  @JsonKey(includeIfNull: true)
  final Dose? dose;
  final Drug drug;

  Map<String, Object?> toJson() => _$FavouriteDrugToJson(this);
}
