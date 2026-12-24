// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'listing.dart';
import 'online_branch.dart';
import 'online_doctor.dart';
import 'online_mode.dart';
import 'online_type.dart';

part 'online_rule.g.dart';

@JsonSerializable()
class OnlineRule {
  const OnlineRule({
    required this.approval,
    required this.branch,
    required this.daysAhead,
    required this.deadlineHours,
    required this.doctor,
    required this.listing,
    required this.maxPerShift,
    required this.modes,
    required this.noticeHours,
    required this.onValue,
    required this.scheduleId,
    required this.typeIds,
    required this.types,
    required this.version,
  });

  factory OnlineRule.fromJson(Map<String, Object?> json) =>
      _$OnlineRuleFromJson(json);

  final bool approval;
  final OnlineBranch branch;
  final int daysAhead;
  final int deadlineHours;
  final OnlineDoctor doctor;
  final Listing listing;
  @JsonKey(includeIfNull: true)
  final int? maxPerShift;
  final List<OnlineMode> modes;
  final int noticeHours;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;
  final String scheduleId;
  final List<String> typeIds;
  final List<OnlineType> types;
  final int version;

  Map<String, Object?> toJson() => _$OnlineRuleToJson(this);
}
