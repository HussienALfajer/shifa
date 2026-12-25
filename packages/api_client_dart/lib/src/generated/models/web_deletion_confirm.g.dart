// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'web_deletion_confirm.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WebDeletionConfirm _$WebDeletionConfirmFromJson(Map<String, dynamic> json) =>
    WebDeletionConfirm(
      appointments: $enumDecode(
        _$DeletionAppointmentsEnumMap,
        json['appointments'],
      ),
      commandId: json['commandId'] as String,
    );

Map<String, dynamic> _$WebDeletionConfirmToJson(WebDeletionConfirm instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'commandId': instance.commandId,
    };

const _$DeletionAppointmentsEnumMap = {
  DeletionAppointments.keep: 'keep',
  DeletionAppointments.cancel: 'cancel',
};
