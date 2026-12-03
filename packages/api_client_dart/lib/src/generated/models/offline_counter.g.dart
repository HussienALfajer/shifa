// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_counter.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCounter _$OfflineCounterFromJson(Map<String, dynamic> json) =>
    OfflineCounter(
      memberId: json['memberId'] as String,
      nextTicketNumber: (json['nextTicketNumber'] as num).toInt(),
      queueId: json['queueId'] as String,
    );

Map<String, dynamic> _$OfflineCounterToJson(OfflineCounter instance) =>
    <String, dynamic>{
      'memberId': instance.memberId,
      'nextTicketNumber': instance.nextTicketNumber,
      'queueId': instance.queueId,
    };
