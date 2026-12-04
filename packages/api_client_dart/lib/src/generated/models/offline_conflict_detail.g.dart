// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_conflict_detail.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineConflictDetail _$OfflineConflictDetailFromJson(
  Map<String, dynamic> json,
) => OfflineConflictDetail(
  at: json['at'] == null ? null : DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  deviceLabel: json['deviceLabel'] as String?,
);

Map<String, dynamic> _$OfflineConflictDetailToJson(
  OfflineConflictDetail instance,
) => <String, dynamic>{
  'at': instance.at?.toIso8601String(),
  'byName': instance.byName,
  'deviceLabel': instance.deviceLabel,
};
