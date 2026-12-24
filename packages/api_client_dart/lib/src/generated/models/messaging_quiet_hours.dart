// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'messaging_quiet_hours.g.dart';

@JsonSerializable()
class MessagingQuietHours {
  const MessagingQuietHours({required this.from, required this.to});

  factory MessagingQuietHours.fromJson(Map<String, Object?> json) =>
      _$MessagingQuietHoursFromJson(json);

  final String from;
  final String to;

  Map<String, Object?> toJson() => _$MessagingQuietHoursToJson(this);
}
