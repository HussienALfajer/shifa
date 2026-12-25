// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'summary_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SummaryChange _$SummaryChangeFromJson(Map<String, dynamic> json) =>
    SummaryChange(
      after: json['after'] as String,
      before: json['before'] as String,
      field: $enumDecode(_$SummaryFieldEnumMap, json['field']),
    );

Map<String, dynamic> _$SummaryChangeToJson(SummaryChange instance) =>
    <String, dynamic>{
      'after': instance.after,
      'before': instance.before,
      'field': instance.field,
    };

const _$SummaryFieldEnumMap = {
  SummaryField.found: 'found',
  SummaryField.todo: 'todo',
  SummaryField.followUp: 'follow_up',
};
