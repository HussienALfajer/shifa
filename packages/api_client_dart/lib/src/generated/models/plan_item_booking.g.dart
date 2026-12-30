// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_item_booking.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanItemBooking _$PlanItemBookingFromJson(Map<String, dynamic> json) =>
    PlanItemBooking(
      id: json['id'] as String,
      startsAt: DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$PlanItemBookingToJson(PlanItemBooking instance) =>
    <String, dynamic>{
      'id': instance.id,
      'startsAt': instance.startsAt.toIso8601String(),
    };
