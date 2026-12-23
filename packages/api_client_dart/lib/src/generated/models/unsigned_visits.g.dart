// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unsigned_visits.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnsignedVisits _$UnsignedVisitsFromJson(Map<String, dynamic> json) =>
    UnsignedVisits(
      afterHours: (json['afterHours'] as num).toInt(),
      empty: (json['empty'] as List<dynamic>)
          .map((e) => UnsignedVisit.fromJson(e as Map<String, dynamic>))
          .toList(),
      newAddenda: (json['newAddenda'] as List<dynamic>)
          .map((e) => AddendumNotice.fromJson(e as Map<String, dynamic>))
          .toList(),
      overdue: (json['overdue'] as List<dynamic>)
          .map((e) => UnsignedVisit.fromJson(e as Map<String, dynamic>))
          .toList(),
      today: (json['today'] as List<dynamic>)
          .map((e) => UnsignedVisit.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$UnsignedVisitsToJson(UnsignedVisits instance) =>
    <String, dynamic>{
      'afterHours': instance.afterHours,
      'empty': instance.empty,
      'newAddenda': instance.newAddenda,
      'overdue': instance.overdue,
      'today': instance.today,
    };
