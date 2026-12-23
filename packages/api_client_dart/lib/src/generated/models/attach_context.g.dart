// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attach_context.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttachContext _$AttachContextFromJson(Map<String, dynamic> json) =>
    AttachContext(
      dailyLimit: (json['dailyLimit'] as num).toInt(),
      todayCount: (json['todayCount'] as num).toInt(),
      visits: (json['visits'] as List<dynamic>)
          .map((e) => AttachVisit.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$AttachContextToJson(AttachContext instance) =>
    <String, dynamic>{
      'dailyLimit': instance.dailyLimit,
      'todayCount': instance.todayCount,
      'visits': instance.visits,
    };
