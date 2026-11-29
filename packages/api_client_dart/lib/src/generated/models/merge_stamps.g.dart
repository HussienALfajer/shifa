// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merge_stamps.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MergeStamps _$MergeStampsFromJson(Map<String, dynamic> json) => MergeStamps(
  keep: DateTime.parse(json['keep'] as String),
  other: DateTime.parse(json['other'] as String),
);

Map<String, dynamic> _$MergeStampsToJson(MergeStamps instance) =>
    <String, dynamic>{
      'keep': instance.keep.toIso8601String(),
      'other': instance.other.toIso8601String(),
    };
