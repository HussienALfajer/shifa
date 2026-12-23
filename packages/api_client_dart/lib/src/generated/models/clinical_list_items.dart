// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_item.dart';

part 'clinical_list_items.g.dart';

@JsonSerializable()
class ClinicalListItems {
  const ClinicalListItems({required this.items, required this.next});

  factory ClinicalListItems.fromJson(Map<String, Object?> json) =>
      _$ClinicalListItemsFromJson(json);

  final List<ClinicalListItem> items;
  @JsonKey(includeIfNull: true)
  final int? next;

  Map<String, Object?> toJson() => _$ClinicalListItemsToJson(this);
}
