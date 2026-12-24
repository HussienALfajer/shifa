// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicQueue _$PublicQueueFromJson(Map<String, dynamic> json) => PublicQueue(
  date: json['date'] as PublicDay,
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  full: json['full'] == null
      ? null
      : PublicFull.fromJson(json['full'] as Map<String, dynamic>),
  nextNumber: (json['nextNumber'] as num?)?.toInt(),
  now: (json['now'] as num?)?.toInt(),
  openUntil: DateTime.parse(json['openUntil'] as String),
  shiftId: json['shiftId'] as WallTime,
);

Map<String, dynamic> _$PublicQueueToJson(PublicQueue instance) =>
    <String, dynamic>{
      'date': instance.date,
      'expectedAt': instance.expectedAt?.toIso8601String(),
      'full': instance.full,
      'nextNumber': instance.nextNumber,
      'now': instance.now,
      'openUntil': instance.openUntil.toIso8601String(),
      'shiftId': instance.shiftId,
    };
