// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug.dart';
import 'favourite_drug.dart';
import 'platform_list_state.dart';

part 'drug_start.g.dart';

@JsonSerializable()
class DrugStart {
  const DrugStart({
    required this.favourites,
    required this.listState,
    required this.recent,
  });

  factory DrugStart.fromJson(Map<String, Object?> json) =>
      _$DrugStartFromJson(json);

  final List<FavouriteDrug> favourites;
  final PlatformListState listState;
  final List<Drug> recent;

  Map<String, Object?> toJson() => _$DrugStartToJson(this);
}
