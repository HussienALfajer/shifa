// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'online_rule.dart';

part 'online_rule_list.g.dart';

@JsonSerializable()
class OnlineRuleList {
  const OnlineRuleList({required this.items});

  factory OnlineRuleList.fromJson(Map<String, Object?> json) =>
      _$OnlineRuleListFromJson(json);

  final List<OnlineRule> items;

  Map<String, Object?> toJson() => _$OnlineRuleListToJson(this);
}
