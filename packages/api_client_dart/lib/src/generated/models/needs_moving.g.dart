// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'needs_moving.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NeedsMoving _$NeedsMovingFromJson(Map<String, dynamic> json) => NeedsMoving(
  clinicPhone: json['clinicPhone'] as String?,
  counts: NeedsMovingCounts.fromJson(json['counts'] as Map<String, dynamic>),
  items: (json['items'] as List<dynamic>)
      .map((e) => NeedsMovingItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$NeedsMovingToJson(NeedsMoving instance) =>
    <String, dynamic>{
      'clinicPhone': instance.clinicPhone,
      'counts': instance.counts,
      'items': instance.items,
      'timeZone': instance.timeZone,
    };
