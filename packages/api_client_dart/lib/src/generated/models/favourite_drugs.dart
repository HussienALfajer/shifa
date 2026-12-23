// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'favourite_drug.dart';

part 'favourite_drugs.g.dart';

@JsonSerializable()
class FavouriteDrugs {
  const FavouriteDrugs({required this.items});

  factory FavouriteDrugs.fromJson(Map<String, Object?> json) =>
      _$FavouriteDrugsFromJson(json);

  final List<FavouriteDrug> items;

  Map<String, Object?> toJson() => _$FavouriteDrugsToJson(this);
}
