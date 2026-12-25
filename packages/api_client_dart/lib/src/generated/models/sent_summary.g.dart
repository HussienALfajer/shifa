// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sent_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SentSummary _$SentSummaryFromJson(Map<String, dynamic> json) => SentSummary(
  followUp: json['followUp'] as String,
  found: json['found'] as String,
  release: Release.fromJson(json['release'] as Map<String, dynamic>),
  todo: json['todo'] as String,
);

Map<String, dynamic> _$SentSummaryToJson(SentSummary instance) =>
    <String, dynamic>{
      'followUp': instance.followUp,
      'found': instance.found,
      'release': instance.release,
      'todo': instance.todo,
    };
