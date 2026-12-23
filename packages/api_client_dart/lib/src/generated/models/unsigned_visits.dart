// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'addendum_notice.dart';
import 'unsigned_visit.dart';

part 'unsigned_visits.g.dart';

@JsonSerializable()
class UnsignedVisits {
  const UnsignedVisits({
    required this.afterHours,
    required this.empty,
    required this.newAddenda,
    required this.overdue,
    required this.today,
  });

  factory UnsignedVisits.fromJson(Map<String, Object?> json) =>
      _$UnsignedVisitsFromJson(json);

  final int afterHours;
  final List<UnsignedVisit> empty;
  final List<AddendumNotice> newAddenda;
  final List<UnsignedVisit> overdue;
  final List<UnsignedVisit> today;

  Map<String, Object?> toJson() => _$UnsignedVisitsToJson(this);
}
