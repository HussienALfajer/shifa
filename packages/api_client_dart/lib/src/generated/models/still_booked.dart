// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_item_booking.dart';

part 'still_booked.g.dart';

@JsonSerializable()
class StillBooked {
  const StillBooked({required this.appointment, required this.itemIds});

  factory StillBooked.fromJson(Map<String, Object?> json) =>
      _$StillBookedFromJson(json);

  final PlanItemBooking appointment;
  final List<String> itemIds;

  Map<String, Object?> toJson() => _$StillBookedToJson(this);
}
