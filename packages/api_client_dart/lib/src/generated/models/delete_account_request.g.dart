// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delete_account_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeleteAccountRequest _$DeleteAccountRequestFromJson(
  Map<String, dynamic> json,
) => DeleteAccountRequest(
  appointments: $enumDecode(
    _$DeletionAppointmentsEnumMap,
    json['appointments'],
  ),
  commandId: json['commandId'] as String,
  proofId: json['proofId'] as String,
);

Map<String, dynamic> _$DeleteAccountRequestToJson(
  DeleteAccountRequest instance,
) => <String, dynamic>{
  'appointments': instance.appointments,
  'commandId': instance.commandId,
  'proofId': instance.proofId,
};

const _$DeletionAppointmentsEnumMap = {
  DeletionAppointments.keep: 'keep',
  DeletionAppointments.cancel: 'cancel',
};
