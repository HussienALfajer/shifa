// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'follow_up_skip_reason.dart';

part 'follow_up_skipped.g.dart';

@JsonSerializable()
class FollowUpSkipped {
  const FollowUpSkipped({required this.reason, required this.visitId});

  factory FollowUpSkipped.fromJson(Map<String, Object?> json) =>
      _$FollowUpSkippedFromJson(json);

  final FollowUpSkipReason reason;
  final String visitId;

  Map<String, Object?> toJson() => _$FollowUpSkippedToJson(this);
}
