// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notice_subject.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NoticeSubject _$NoticeSubjectFromJson(Map<String, dynamic> json) =>
    NoticeSubject(
      appointmentId: json['appointmentId'] as String?,
      doctorName: json['doctorName'] as String?,
      patientName: json['patientName'] as String?,
      startsAt: json['startsAt'] == null
          ? null
          : DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$NoticeSubjectToJson(NoticeSubject instance) =>
    <String, dynamic>{
      'appointmentId': instance.appointmentId,
      'doctorName': instance.doctorName,
      'patientName': instance.patientName,
      'startsAt': instance.startsAt?.toIso8601String(),
    };
