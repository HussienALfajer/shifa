// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_breakdown.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportBreakdown _$ReportBreakdownFromJson(Map<String, dynamic> json) =>
    ReportBreakdown(
      booked: (json['booked'] as num).toInt(),
      cancelled: (json['cancelled'] as num).toInt(),
      key: json['key'] as String,
      noShow: (json['noShow'] as num).toInt(),
      noShowRate: json['noShowRate'] as String?,
      seen: (json['seen'] as num).toInt(),
    );

Map<String, dynamic> _$ReportBreakdownToJson(ReportBreakdown instance) =>
    <String, dynamic>{
      'booked': instance.booked,
      'cancelled': instance.cancelled,
      'key': instance.key,
      'noShow': instance.noShow,
      'noShowRate': instance.noShowRate,
      'seen': instance.seen,
    };
