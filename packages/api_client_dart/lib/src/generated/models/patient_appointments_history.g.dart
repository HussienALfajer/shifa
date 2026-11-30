// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_appointments_history.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAppointmentsHistory _$PatientAppointmentsHistoryFromJson(
  Map<String, dynamic> json,
) => PatientAppointmentsHistory(
  items: (json['items'] as List<dynamic>)
      .map((e) => PatientAppointmentRow.fromJson(e as Map<String, dynamic>))
      .toList(),
  page: (json['page'] as num).toInt(),
  total: (json['total'] as num).toInt(),
);

Map<String, dynamic> _$PatientAppointmentsHistoryToJson(
  PatientAppointmentsHistory instance,
) => <String, dynamic>{
  'items': instance.items,
  'page': instance.page,
  'total': instance.total,
};
