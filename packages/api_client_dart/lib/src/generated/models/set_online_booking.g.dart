// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_online_booking.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetOnlineBooking _$SetOnlineBookingFromJson(Map<String, dynamic> json) =>
    SetOnlineBooking(
      blocked: json['blocked'] as bool,
      commandId: json['commandId'] as String,
      expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
    );

Map<String, dynamic> _$SetOnlineBookingToJson(SetOnlineBooking instance) =>
    <String, dynamic>{
      'blocked': instance.blocked,
      'commandId': instance.commandId,
      'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
    };
