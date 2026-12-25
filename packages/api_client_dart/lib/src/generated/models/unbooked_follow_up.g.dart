// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unbooked_follow_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnbookedFollowUp _$UnbookedFollowUpFromJson(Map<String, dynamic> json) =>
    UnbookedFollowUp(
      date: json['date'] as String,
      doctorId: json['doctorId'] as String,
      doctorName: json['doctorName'] as String?,
      fileNumber: (json['fileNumber'] as num?)?.toInt(),
      lastReminder: json['lastReminder'] == null
          ? null
          : FollowUpReminder.fromJson(
              json['lastReminder'] as Map<String, dynamic>,
            ),
      optIn: $enumDecode(_$OptInStateEnumMap, json['optIn']),
      overdueDays: (json['overdueDays'] as num).toInt(),
      patient: TaskPatient.fromJson(json['patient'] as Map<String, dynamic>),
      phone: json['phone'] as String?,
      remindable: json['remindable'] as bool,
      visitId: json['visitId'] as String,
    );

Map<String, dynamic> _$UnbookedFollowUpToJson(UnbookedFollowUp instance) =>
    <String, dynamic>{
      'date': instance.date,
      'doctorId': instance.doctorId,
      'doctorName': instance.doctorName,
      'fileNumber': instance.fileNumber,
      'lastReminder': instance.lastReminder,
      'optIn': instance.optIn,
      'overdueDays': instance.overdueDays,
      'patient': instance.patient,
      'phone': instance.phone,
      'remindable': instance.remindable,
      'visitId': instance.visitId,
    };

const _$OptInStateEnumMap = {
  OptInState.valueOn: 'on',
  OptInState.never: 'never',
  OptInState.stopped: 'stopped',
};
