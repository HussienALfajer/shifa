// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'follow_up_skipped.dart';

part 'follow_ups_reminded.g.dart';

@JsonSerializable()
class FollowUpsReminded {
  const FollowUpsReminded({
    required this.manual,
    required this.queued,
    required this.skipped,
  });

  factory FollowUpsReminded.fromJson(Map<String, Object?> json) =>
      _$FollowUpsRemindedFromJson(json);

  final int manual;
  final int queued;
  final List<FollowUpSkipped> skipped;

  Map<String, Object?> toJson() => _$FollowUpsRemindedToJson(this);
}
