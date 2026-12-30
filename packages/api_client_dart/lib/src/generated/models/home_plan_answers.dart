// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'home_item_branch.dart';

part 'home_plan_answers.g.dart';

@JsonSerializable()
class HomePlanAnswers {
  const HomePlanAnswers({
    required this.branches,
    required this.count,
    required this.nextBooked,
    required this.oldestAt,
    required this.takesBack,
  });

  factory HomePlanAnswers.fromJson(Map<String, Object?> json) =>
      _$HomePlanAnswersFromJson(json);

  final List<HomeItemBranch> branches;
  final int count;
  @JsonKey(includeIfNull: true)
  final DateTime? nextBooked;
  final DateTime oldestAt;
  final int takesBack;

  Map<String, Object?> toJson() => _$HomePlanAnswersToJson(this);
}
