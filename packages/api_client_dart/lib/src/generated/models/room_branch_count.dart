// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'room_branch_count.g.dart';

@JsonSerializable()
class RoomBranchCount {
  const RoomBranchCount({
    required this.active,
    required this.archived,
    required this.branchId,
  });

  factory RoomBranchCount.fromJson(Map<String, Object?> json) =>
      _$RoomBranchCountFromJson(json);

  final int active;
  final int archived;
  final String branchId;

  Map<String, Object?> toJson() => _$RoomBranchCountToJson(this);
}
