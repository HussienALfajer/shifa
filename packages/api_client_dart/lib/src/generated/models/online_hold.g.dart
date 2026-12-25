// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_hold.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineHold _$OnlineHoldFromJson(Map<String, dynamic> json) => OnlineHold(
  doctorId: json['doctorId'] as String,
  endsAt: json['endsAt'] == null
      ? null
      : DateTime.parse(json['endsAt'] as String),
  startsAt: DateTime.parse(json['startsAt'] as String),
  until: DateTime.parse(json['until'] as String),
);

Map<String, dynamic> _$OnlineHoldToJson(OnlineHold instance) =>
    <String, dynamic>{
      'doctorId': instance.doctorId,
      'endsAt': instance.endsAt?.toIso8601String(),
      'startsAt': instance.startsAt.toIso8601String(),
      'until': instance.until.toIso8601String(),
    };
