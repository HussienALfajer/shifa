// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionDay _$SessionDayFromJson(Map<String, dynamic> json) => SessionDay(
  branchId: json['branchId'] as String,
  date: json['date'] as String,
  day: (json['day'] as List<dynamic>)
      .map((e) => SessionDayCurrency.fromJson(e as Map<String, dynamic>))
      .toList(),
  nonCash: Money.fromJson(json['nonCash'] as Map<String, dynamic>),
  roundingTotal: Money.fromJson(json['roundingTotal'] as Map<String, dynamic>),
  sessions: (json['sessions'] as List<dynamic>)
      .map((e) => Session.fromJson(e as Map<String, dynamic>))
      .toList(),
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$SessionDayToJson(SessionDay instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'date': instance.date,
      'day': instance.day,
      'nonCash': instance.nonCash,
      'roundingTotal': instance.roundingTotal,
      'sessions': instance.sessions,
      'timeZone': instance.timeZone,
    };
