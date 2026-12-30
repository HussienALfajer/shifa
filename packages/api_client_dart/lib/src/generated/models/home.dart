// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'home_billing.dart';
import 'home_branch.dart';
import 'home_item.dart';
import 'home_main.dart';
import 'home_part.dart';
import 'home_plan_answers.dart';
import 'home_queue.dart';
import 'home_second.dart';
import 'home_setup.dart';

part 'home.g.dart';

@JsonSerializable()
class Home {
  const Home({
    required this.billing,
    required this.branchId,
    required this.branches,
    required this.day,
    required this.failed,
    required this.generatedAt,
    required this.main,
    required this.mine,
    required this.planAnswers,
    required this.queue,
    required this.received,
    required this.second,
    required this.setup,
    required this.timeZone,
    required this.waiting,
  });

  factory Home.fromJson(Map<String, Object?> json) => _$HomeFromJson(json);

  @JsonKey(includeIfNull: true)
  final HomeBilling? billing;
  @JsonKey(includeIfNull: true)
  final String? branchId;
  final List<HomeBranch> branches;
  final String day;
  final List<HomePart> failed;
  final DateTime generatedAt;
  final HomeMain main;
  @JsonKey(includeIfNull: true)
  final HomeQueue? mine;
  @JsonKey(includeIfNull: true)
  final HomePlanAnswers? planAnswers;
  @JsonKey(includeIfNull: true)
  final HomeQueue? queue;
  final bool received;
  @JsonKey(includeIfNull: true)
  final HomeSecond? second;
  @JsonKey(includeIfNull: true)
  final HomeSetup? setup;
  final String timeZone;
  final List<HomeItem> waiting;

  Map<String, Object?> toJson() => _$HomeToJson(this);
}
