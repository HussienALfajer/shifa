// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_point.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportPoint _$ReportPointFromJson(Map<String, dynamic> json) => ReportPoint(
  day: json['day'] as String,
  values: (json['values'] as List<dynamic>)
      .map((e) => ReportCell.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReportPointToJson(ReportPoint instance) =>
    <String, dynamic>{'day': instance.day, 'values': instance.values};
