// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'favourite.dart';

part 'favourite_list.g.dart';

@JsonSerializable()
class FavouriteList {
  const FavouriteList({required this.items});

  factory FavouriteList.fromJson(Map<String, Object?> json) =>
      _$FavouriteListFromJson(json);

  final List<Favourite> items;

  Map<String, Object?> toJson() => _$FavouriteListToJson(this);
}
