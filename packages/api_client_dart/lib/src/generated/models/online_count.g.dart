// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_count.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineCount _$OnlineCountFromJson(Map<String, dynamic> json) => OnlineCount(
  booked: (json['booked'] as num).toInt(),
  requests: (json['requests'] as num).toInt(),
);

Map<String, dynamic> _$OnlineCountToJson(OnlineCount instance) =>
    <String, dynamic>{'booked': instance.booked, 'requests': instance.requests};
