// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_unconverted.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportUnconverted _$ReportUnconvertedFromJson(Map<String, dynamic> json) =>
    ReportUnconverted(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      count: (json['count'] as num).toInt(),
      figure: json['figure'] as String,
    );

Map<String, dynamic> _$ReportUnconvertedToJson(ReportUnconverted instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'count': instance.count,
      'figure': instance.figure,
    };
