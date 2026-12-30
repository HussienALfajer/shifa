// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'still_booked.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StillBooked _$StillBookedFromJson(Map<String, dynamic> json) => StillBooked(
  appointment: PlanItemBooking.fromJson(
    json['appointment'] as Map<String, dynamic>,
  ),
  itemIds: (json['itemIds'] as List<dynamic>).map((e) => e as String).toList(),
);

Map<String, dynamic> _$StillBookedToJson(StillBooked instance) =>
    <String, dynamic>{
      'appointment': instance.appointment,
      'itemIds': instance.itemIds,
    };
