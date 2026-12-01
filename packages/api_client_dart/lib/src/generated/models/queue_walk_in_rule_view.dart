// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_walk_in_rule.dart';

part 'queue_walk_in_rule_view.g.dart';

@JsonSerializable()
class QueueWalkInRuleView {
  const QueueWalkInRuleView({required this.n, required this.rule});

  factory QueueWalkInRuleView.fromJson(Map<String, Object?> json) =>
      _$QueueWalkInRuleViewFromJson(json);

  final int n;
  final QueueWalkInRule rule;

  Map<String, Object?> toJson() => _$QueueWalkInRuleViewToJson(this);
}
