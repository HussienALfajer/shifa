// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'screen_show_by.dart';

part 'update_queue_screen.g.dart';

@JsonSerializable()
class UpdateQueueScreen {
  const UpdateQueueScreen({
    required this.expectedUpdatedAt,
    required this.name,
    required this.showBy,
    this.memberIds,
    this.roomIds,
  });

  factory UpdateQueueScreen.fromJson(Map<String, Object?> json) =>
      _$UpdateQueueScreenFromJson(json);

  final DateTime expectedUpdatedAt;
  @JsonKey(includeIfNull: false)
  final List<String>? memberIds;
  final String name;
  @JsonKey(includeIfNull: false)
  final List<String>? roomIds;
  final ScreenShowBy showBy;

  Map<String, Object?> toJson() => _$UpdateQueueScreenToJson(this);
}
