// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'session.dart';
import 'session_day_currency.dart';

part 'session_day.g.dart';

@JsonSerializable()
class SessionDay {
  const SessionDay({
    required this.branchId,
    required this.date,
    required this.day,
    required this.nonCash,
    required this.roundingTotal,
    required this.sessions,
    required this.timeZone,
  });

  factory SessionDay.fromJson(Map<String, Object?> json) =>
      _$SessionDayFromJson(json);

  final String branchId;
  final String date;
  final List<SessionDayCurrency> day;
  final Money nonCash;
  final Money roundingTotal;
  final List<Session> sessions;
  final String timeZone;

  Map<String, Object?> toJson() => _$SessionDayToJson(this);
}
