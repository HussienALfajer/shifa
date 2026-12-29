// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_merge.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthMerge _$MouthMergeFromJson(Map<String, dynamic> json) => MouthMerge(
  kept: (json['kept'] as List<dynamic>).map((e) => e as String).toList(),
  lastEventId: json['lastEventId'] as String,
  other: (json['other'] as List<dynamic>).map((e) => e as String).toList(),
);

Map<String, dynamic> _$MouthMergeToJson(MouthMerge instance) =>
    <String, dynamic>{
      'kept': instance.kept,
      'lastEventId': instance.lastEventId,
      'other': instance.other,
    };
