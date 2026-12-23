// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_ending.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryEnding _$HistoryEndingFromJson(Map<String, dynamic> json) =>
    HistoryEnding(
      byName: json['byName'] as String?,
      onValue: json['on'] as String,
      reason: json['reason'] as String,
    );

Map<String, dynamic> _$HistoryEndingToJson(HistoryEnding instance) =>
    <String, dynamic>{
      'byName': instance.byName,
      'on': instance.onValue,
      'reason': instance.reason,
    };
