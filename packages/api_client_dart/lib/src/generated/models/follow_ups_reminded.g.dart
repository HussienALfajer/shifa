// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'follow_ups_reminded.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FollowUpsReminded _$FollowUpsRemindedFromJson(Map<String, dynamic> json) =>
    FollowUpsReminded(
      manual: (json['manual'] as num).toInt(),
      queued: (json['queued'] as num).toInt(),
      skipped: (json['skipped'] as List<dynamic>)
          .map((e) => FollowUpSkipped.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$FollowUpsRemindedToJson(FollowUpsReminded instance) =>
    <String, dynamic>{
      'manual': instance.manual,
      'queued': instance.queued,
      'skipped': instance.skipped,
    };
