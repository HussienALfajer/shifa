// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'messaging_clinics_today.g.dart';

@JsonSerializable()
class MessagingClinicsToday {
  const MessagingClinicsToday({
    required this.failedToday,
    required this.linked,
    required this.sentToday,
  });

  factory MessagingClinicsToday.fromJson(Map<String, Object?> json) =>
      _$MessagingClinicsTodayFromJson(json);

  final int failedToday;
  final int linked;
  final int sentToday;

  Map<String, Object?> toJson() => _$MessagingClinicsTodayToJson(this);
}
