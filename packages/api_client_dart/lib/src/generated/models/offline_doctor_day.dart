// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_counter.dart';
import 'queue_card.dart';

part 'offline_doctor_day.g.dart';

@JsonSerializable()
class OfflineDoctorDay {
  const OfflineDoctorDay({required this.card, required this.counters});

  factory OfflineDoctorDay.fromJson(Map<String, Object?> json) =>
      _$OfflineDoctorDayFromJson(json);

  @JsonKey(includeIfNull: true)
  final QueueCard? card;
  final List<OfflineCounter> counters;

  Map<String, Object?> toJson() => _$OfflineDoctorDayToJson(this);
}
