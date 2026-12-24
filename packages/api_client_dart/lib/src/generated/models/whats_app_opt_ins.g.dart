// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_opt_ins.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppOptIns _$WhatsAppOptInsFromJson(Map<String, dynamic> json) =>
    WhatsAppOptIns(
      count: (json['count'] as num).toInt(),
      lastWeek: (json['lastWeek'] as num).toInt(),
      ofActivePatients: (json['ofActivePatients'] as num).toInt(),
    );

Map<String, dynamic> _$WhatsAppOptInsToJson(WhatsAppOptIns instance) =>
    <String, dynamic>{
      'count': instance.count,
      'lastWeek': instance.lastWeek,
      'ofActivePatients': instance.ofActivePatients,
    };
