// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attach_visit.dart';

part 'attach_context.g.dart';

@JsonSerializable()
class AttachContext {
  const AttachContext({
    required this.dailyLimit,
    required this.todayCount,
    required this.visits,
  });

  factory AttachContext.fromJson(Map<String, Object?> json) =>
      _$AttachContextFromJson(json);

  final int dailyLimit;
  final int todayCount;
  final List<AttachVisit> visits;

  Map<String, Object?> toJson() => _$AttachContextToJson(this);
}
