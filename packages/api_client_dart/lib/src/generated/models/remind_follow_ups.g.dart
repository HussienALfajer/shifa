// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'remind_follow_ups.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RemindFollowUps _$RemindFollowUpsFromJson(Map<String, dynamic> json) =>
    RemindFollowUps(
      commandId: json['commandId'] as String,
      visitIds: (json['visitIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$RemindFollowUpsToJson(RemindFollowUps instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'visitIds': instance.visitIds,
    };
