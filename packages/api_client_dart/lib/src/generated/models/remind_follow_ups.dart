// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'remind_follow_ups.g.dart';

@JsonSerializable()
class RemindFollowUps {
  const RemindFollowUps({required this.commandId, required this.visitIds});

  factory RemindFollowUps.fromJson(Map<String, Object?> json) =>
      _$RemindFollowUpsFromJson(json);

  final String commandId;
  final List<String> visitIds;

  Map<String, Object?> toJson() => _$RemindFollowUpsToJson(this);
}
