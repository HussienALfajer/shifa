// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_walk_in_rule.dart';

part 'queue_pending_rule.g.dart';

@JsonSerializable()
class QueuePendingRule {
  const QueuePendingRule({
    required this.appliesFrom,
    required this.n,
    required this.walkInRule,
  });

  factory QueuePendingRule.fromJson(Map<String, Object?> json) =>
      _$QueuePendingRuleFromJson(json);

  final DateTime appliesFrom;
  final int n;
  final QueueWalkInRule walkInRule;

  Map<String, Object?> toJson() => _$QueuePendingRuleToJson(this);
}
