// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_allowed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentAllowed _$AppointmentAllowedFromJson(Map<String, dynamic> json) =>
    AppointmentAllowed(
      cancel: json['cancel'] as bool,
      confirm: json['confirm'] as bool,
      reschedule: json['reschedule'] as bool,
    );

Map<String, dynamic> _$AppointmentAllowedToJson(AppointmentAllowed instance) =>
    <String, dynamic>{
      'cancel': instance.cancel,
      'confirm': instance.confirm,
      'reschedule': instance.reschedule,
    };
