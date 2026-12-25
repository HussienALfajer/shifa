// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperSummary _$PaperSummaryFromJson(Map<String, dynamic> json) => PaperSummary(
  changed: (json['changed'] as List<dynamic>)
      .map((e) => SummaryChange.fromJson(e as Map<String, dynamic>))
      .toList(),
  followUp: json['followUp'] as String,
  found: json['found'] as String,
  todo: json['todo'] as String,
);

Map<String, dynamic> _$PaperSummaryToJson(PaperSummary instance) =>
    <String, dynamic>{
      'changed': instance.changed,
      'followUp': instance.followUp,
      'found': instance.found,
      'todo': instance.todo,
    };
