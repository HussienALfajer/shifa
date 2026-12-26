// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'home_item_branch.dart';
import 'home_item_key.dart';
import 'home_item_parts.dart';

part 'home_item.g.dart';

@JsonSerializable()
class HomeItem {
  const HomeItem({
    required this.branches,
    required this.count,
    required this.key,
    required this.oldestAt,
    required this.parts,
  });

  factory HomeItem.fromJson(Map<String, Object?> json) =>
      _$HomeItemFromJson(json);

  final List<HomeItemBranch> branches;
  final int count;
  final HomeItemKey key;
  @JsonKey(includeIfNull: true)
  final DateTime? oldestAt;
  @JsonKey(includeIfNull: true)
  final HomeItemParts? parts;

  Map<String, Object?> toJson() => _$HomeItemToJson(this);
}
