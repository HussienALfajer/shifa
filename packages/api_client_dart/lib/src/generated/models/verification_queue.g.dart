// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationQueue _$VerificationQueueFromJson(Map<String, dynamic> json) =>
    VerificationQueue(
      counts: VerificationCounts.fromJson(
        json['counts'] as Map<String, dynamic>,
      ),
      items: (json['items'] as List<dynamic>)
          .map((e) => VerificationItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      next: json['next'] as String?,
    );

Map<String, dynamic> _$VerificationQueueToJson(VerificationQueue instance) =>
    <String, dynamic>{
      'counts': instance.counts,
      'items': instance.items,
      'next': instance.next,
    };
