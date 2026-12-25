// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unbooked_follow_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnbookedFollowUp _$UnbookedFollowUpFromJson(Map<String, dynamic> json) =>
    UnbookedFollowUp(
      date: json['date'] as String,
      doctorName: json['doctorName'] as String?,
      lastReminder: json['lastReminder'] == null
          ? null
          : FollowUpReminder.fromJson(
              json['lastReminder'] as Map<String, dynamic>,
            ),
      optIn: $enumDecode(_$OptInStateEnumMap, json['optIn']),
      overdueDays: (json['overdueDays'] as num).toInt(),
      patient: TaskPatient.fromJson(json['patient'] as Map<String, dynamic>),
      remindable: json['remindable'] as bool,
      visitId: json['visitId'] as String,
    );

Map<String, dynamic> _$UnbookedFollowUpToJson(UnbookedFollowUp instance) =>
    <String, dynamic>{
      'date': instance.date,
      'doctorName': instance.doctorName,
      'lastReminder': instance.lastReminder,
      'optIn': instance.optIn,
      'overdueDays': instance.overdueDays,
      'patient': instance.patient,
      'remindable': instance.remindable,
      'visitId': instance.visitId,
    };

const _$OptInStateEnumMap = {
  OptInState.valueOn: 'on',
  OptInState.never: 'never',
  OptInState.stopped: 'stopped',
};
