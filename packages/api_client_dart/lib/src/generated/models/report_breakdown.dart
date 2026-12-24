// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_breakdown.g.dart';

@JsonSerializable()
class ReportBreakdown {
  const ReportBreakdown({
    required this.booked,
    required this.cancelled,
    required this.key,
    required this.noShow,
    required this.noShowRate,
    required this.seen,
  });

  factory ReportBreakdown.fromJson(Map<String, Object?> json) =>
      _$ReportBreakdownFromJson(json);

  final int booked;
  final int cancelled;
  final String key;
  final int noShow;
  @JsonKey(includeIfNull: true)
  final String? noShowRate;
  final int seen;

  Map<String, Object?> toJson() => _$ReportBreakdownToJson(this);
}
