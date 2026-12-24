// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'unbooked_follow_up.dart';

part 'follow_up_list.g.dart';

@JsonSerializable()
class FollowUpList {
  const FollowUpList({
    required this.eventOn,
    required this.items,
    required this.nextCursor,
    required this.total,
  });

  factory FollowUpList.fromJson(Map<String, Object?> json) =>
      _$FollowUpListFromJson(json);

  final bool eventOn;
  final List<UnbookedFollowUp> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final int total;

  Map<String, Object?> toJson() => _$FollowUpListToJson(this);
}
