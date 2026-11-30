// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'room.dart';
import 'room_branch_count.dart';

part 'room_list.g.dart';

@JsonSerializable()
class RoomList {
  const RoomList({required this.countsByBranch, required this.items});

  factory RoomList.fromJson(Map<String, Object?> json) =>
      _$RoomListFromJson(json);

  final List<RoomBranchCount> countsByBranch;
  final List<Room> items;

  Map<String, Object?> toJson() => _$RoomListToJson(this);
}
