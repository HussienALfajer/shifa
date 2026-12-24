// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_log_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallLogSummary _$CallLogSummaryFromJson(Map<String, dynamic> json) =>
    CallLogSummary(
      calls: (json['calls'] as num).toInt(),
      heard: (json['heard'] as num).toInt(),
      recalls: (json['recalls'] as num).toInt(),
      unheard: (json['unheard'] as num).toInt(),
    );

Map<String, dynamic> _$CallLogSummaryToJson(CallLogSummary instance) =>
    <String, dynamic>{
      'calls': instance.calls,
      'heard': instance.heard,
      'recalls': instance.recalls,
      'unheard': instance.unheard,
    };
