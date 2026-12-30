// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_item_booking.g.dart';

@JsonSerializable()
class PlanItemBooking {
  const PlanItemBooking({required this.id, required this.startsAt});

  factory PlanItemBooking.fromJson(Map<String, Object?> json) =>
      _$PlanItemBookingFromJson(json);

  final String id;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$PlanItemBookingToJson(this);
}
