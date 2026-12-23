// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_follow_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitFollowUp _$VisitFollowUpFromJson(Map<String, dynamic> json) =>
    VisitFollowUp(
      appointment: FollowUpAppointment.fromJson(
        json['appointment'] as Map<String, dynamic>,
      ),
      date: json['date'] as String,
      interval: $enumDecode(_$FollowUpIntervalEnumMap, json['interval']),
    );

Map<String, dynamic> _$VisitFollowUpToJson(VisitFollowUp instance) =>
    <String, dynamic>{
      'appointment': instance.appointment,
      'date': instance.date,
      'interval': instance.interval,
    };

const _$FollowUpIntervalEnumMap = {
  FollowUpInterval.value1w: '1w',
  FollowUpInterval.value2w: '2w',
  FollowUpInterval.value1m: '1m',
  FollowUpInterval.value3m: '3m',
  FollowUpInterval.other: 'other',
};
