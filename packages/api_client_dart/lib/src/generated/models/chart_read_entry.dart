// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'session_role.dart';

part 'chart_read_entry.g.dart';

@JsonSerializable()
class ChartReadEntry {
  const ChartReadEntry({
    required this.actorName,
    required this.at,
    required this.branchName,
    required this.roles,
    required this.sensitiveIncluded,
    required this.support,
    required this.supportAgentName,
  });

  factory ChartReadEntry.fromJson(Map<String, Object?> json) =>
      _$ChartReadEntryFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? actorName;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? branchName;
  final List<SessionRole> roles;
  final bool sensitiveIncluded;
  final bool support;
  @JsonKey(includeIfNull: true)
  final String? supportAgentName;

  Map<String, Object?> toJson() => _$ChartReadEntryToJson(this);
}
