// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'confirm_appointment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConfirmAppointmentRequest _$ConfirmAppointmentRequestFromJson(
  Map<String, dynamic> json,
) => ConfirmAppointmentRequest(
  channel: $enumDecode(_$ConfirmChannelEnumMap, json['channel']),
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  replyId: json['replyId'] as String?,
);

Map<String, dynamic> _$ConfirmAppointmentRequestToJson(
  ConfirmAppointmentRequest instance,
) => <String, dynamic>{
  'channel': instance.channel,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'replyId': ?instance.replyId,
};

const _$ConfirmChannelEnumMap = {
  ConfirmChannel.phone: 'phone',
  ConfirmChannel.whatsapp: 'whatsapp',
  ConfirmChannel.inPerson: 'in_person',
};
