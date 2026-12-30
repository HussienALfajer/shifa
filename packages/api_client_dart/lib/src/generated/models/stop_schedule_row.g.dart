// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_schedule_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopScheduleRow _$StopScheduleRowFromJson(Map<String, dynamic> json) =>
    StopScheduleRow(
      after: Money.fromJson(json['after'] as Map<String, dynamic>),
      before: Money.fromJson(json['before'] as Map<String, dynamic>),
      dueDate: json['dueDate'] as String?,
      invoiceId: json['invoiceId'] as String,
    );

Map<String, dynamic> _$StopScheduleRowToJson(StopScheduleRow instance) =>
    <String, dynamic>{
      'after': instance.after,
      'before': instance.before,
      'dueDate': instance.dueDate,
      'invoiceId': instance.invoiceId,
    };
