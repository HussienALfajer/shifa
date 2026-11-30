// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'calendar_closure.g.dart';

@JsonSerializable()
class CalendarClosure {
  const CalendarClosure({required this.reason});

  factory CalendarClosure.fromJson(Map<String, Object?> json) =>
      _$CalendarClosureFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? reason;

  Map<String, Object?> toJson() => _$CalendarClosureToJson(this);
}
