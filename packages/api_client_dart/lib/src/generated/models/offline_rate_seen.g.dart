// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_rate_seen.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineRateSeen _$OfflineRateSeenFromJson(Map<String, dynamic> json) =>
    OfflineRateSeen(
      give: json['give'] as String,
      rateId: json['rateId'] as String,
      receive: json['receive'] as String,
    );

Map<String, dynamic> _$OfflineRateSeenToJson(OfflineRateSeen instance) =>
    <String, dynamic>{
      'give': instance.give,
      'rateId': instance.rateId,
      'receive': instance.receive,
    };
