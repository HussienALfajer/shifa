// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_appointments_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAppointmentsCard _$PatientAppointmentsCardFromJson(
  Map<String, dynamic> json,
) => PatientAppointmentsCard(
  allowed: PatientAppointmentsAllowed.fromJson(
    json['allowed'] as Map<String, dynamic>,
  ),
  cancelledCount: (json['cancelledCount'] as num).toInt(),
  lastPast: json['lastPast'] == null
      ? null
      : PatientLastPast.fromJson(json['lastPast'] as Map<String, dynamic>),
  lastTypeIdByDoctor: Map<String, String>.from(
    json['lastTypeIdByDoctor'] as Map,
  ),
  noShowCount: (json['noShowCount'] as num).toInt(),
  pastCount: (json['pastCount'] as num).toInt(),
  upcoming: (json['upcoming'] as List<dynamic>)
      .map((e) => PatientAppointmentRow.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PatientAppointmentsCardToJson(
  PatientAppointmentsCard instance,
) => <String, dynamic>{
  'allowed': instance.allowed,
  'cancelledCount': instance.cancelledCount,
  'lastPast': instance.lastPast,
  'lastTypeIdByDoctor': instance.lastTypeIdByDoctor,
  'noShowCount': instance.noShowCount,
  'pastCount': instance.pastCount,
  'upcoming': instance.upcoming,
};
