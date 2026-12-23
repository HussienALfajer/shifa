// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug_found.dart';
import 'platform_list_state.dart';

part 'drug_search_result.g.dart';

@JsonSerializable()
class DrugSearchResult {
  const DrugSearchResult({required this.items, required this.listState});

  factory DrugSearchResult.fromJson(Map<String, Object?> json) =>
      _$DrugSearchResultFromJson(json);

  final List<DrugFound> items;
  final PlatformListState listState;

  Map<String, Object?> toJson() => _$DrugSearchResultToJson(this);
}
