// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'messaging_day.g.dart';

@JsonSerializable()
class MessagingDay {
  const MessagingDay({
    required this.date,
    required this.failed,
    required this.sent,
  });

  factory MessagingDay.fromJson(Map<String, Object?> json) =>
      _$MessagingDayFromJson(json);

  final DateTime date;
  final int failed;
  final int sent;

  Map<String, Object?> toJson() => _$MessagingDayToJson(this);
}
