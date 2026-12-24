// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_cell.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportCell _$ReportCellFromJson(Map<String, dynamic> json) => ReportCell(
  code: json['code'] as String?,
  count: (json['count'] as num?)?.toInt(),
  date: json['date'] as String?,
  money: json['money'] == null
      ? null
      : Money.fromJson(json['money'] as Map<String, dynamic>),
  percent: json['percent'] as String?,
  text: json['text'] as String?,
);

Map<String, dynamic> _$ReportCellToJson(ReportCell instance) =>
    <String, dynamic>{
      'code': ?instance.code,
      'count': ?instance.count,
      'date': ?instance.date,
      'money': ?instance.money,
      'percent': ?instance.percent,
      'text': ?instance.text,
    };
