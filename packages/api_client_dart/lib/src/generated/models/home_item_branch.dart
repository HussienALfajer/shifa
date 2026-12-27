// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'home_item_branch.g.dart';

@JsonSerializable()
class HomeItemBranch {
  const HomeItemBranch({required this.branchId, required this.count});

  factory HomeItemBranch.fromJson(Map<String, Object?> json) =>
      _$HomeItemBranchFromJson(json);

  final String branchId;
  final int count;

  Map<String, Object?> toJson() => _$HomeItemBranchToJson(this);
}
