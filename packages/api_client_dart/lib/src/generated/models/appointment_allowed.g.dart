// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_allowed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentAllowed _$AppointmentAllowedFromJson(Map<String, dynamic> json) =>
    AppointmentAllowed(
      arrive: json['arrive'] as bool,
      cancel: json['cancel'] as bool,
      confirm: json['confirm'] as bool,
      noShow: json['noShow'] as bool,
      reschedule: json['reschedule'] as bool,
    );

Map<String, dynamic> _$AppointmentAllowedToJson(AppointmentAllowed instance) =>
    <String, dynamic>{
      'arrive': instance.arrive,
      'cancel': instance.cancel,
      'confirm': instance.confirm,
      'noShow': instance.noShow,
      'reschedule': instance.reschedule,
    };
