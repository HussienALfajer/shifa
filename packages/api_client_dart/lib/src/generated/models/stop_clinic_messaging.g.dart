// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_clinic_messaging.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopClinicMessaging _$StopClinicMessagingFromJson(Map<String, dynamic> json) =>
    StopClinicMessaging(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      reason: json['reason'] as String?,
      stopped: json['stopped'] as bool,
    );

Map<String, dynamic> _$StopClinicMessagingToJson(
  StopClinicMessaging instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
  'stopped': instance.stopped,
};
