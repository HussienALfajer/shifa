// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'joined_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

JoinedPatient _$JoinedPatientFromJson(Map<String, dynamic> json) =>
    JoinedPatient(
      appointments: (json['appointments'] as List<dynamic>)
          .map((e) => AppointmentCard.fromJson(e as Map<String, dynamic>))
          .toList(),
      patientId: json['patientId'] as String,
    );

Map<String, dynamic> _$JoinedPatientToJson(JoinedPatient instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'patientId': instance.patientId,
    };
