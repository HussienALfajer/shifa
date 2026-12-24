// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_summary_draft.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitSummaryDraft _$VisitSummaryDraftFromJson(Map<String, dynamic> json) =>
    VisitSummaryDraft(
      followUp: json['followUp'] as String,
      found: json['found'] as String,
      todo: json['todo'] as String,
    );

Map<String, dynamic> _$VisitSummaryDraftToJson(VisitSummaryDraft instance) =>
    <String, dynamic>{
      'followUp': instance.followUp,
      'found': instance.found,
      'todo': instance.todo,
    };
