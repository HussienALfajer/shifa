// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'home_billing.dart';
import 'home_branch_queue.dart';

part 'home_branch.g.dart';

@JsonSerializable()
class HomeBranch {
  const HomeBranch({
    required this.billing,
    required this.branchId,
    required this.items,
    required this.name,
    required this.queue,
    required this.working,
  });

  factory HomeBranch.fromJson(Map<String, Object?> json) =>
      _$HomeBranchFromJson(json);

  @JsonKey(includeIfNull: true)
  final HomeBilling? billing;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final int? items;
  final String name;
  @JsonKey(includeIfNull: true)
  final HomeBranchQueue? queue;
  final bool working;

  Map<String, Object?> toJson() => _$HomeBranchToJson(this);
}
