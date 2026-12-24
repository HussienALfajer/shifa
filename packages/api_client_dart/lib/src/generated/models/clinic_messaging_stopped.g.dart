// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_messaging_stopped.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicMessagingStopped _$ClinicMessagingStoppedFromJson(
  Map<String, dynamic> json,
) => ClinicMessagingStopped(
  messaging: ClinicMessaging.fromJson(
    json['messaging'] as Map<String, dynamic>,
  ),
  movedToTasks: (json['movedToTasks'] as num).toInt(),
);

Map<String, dynamic> _$ClinicMessagingStoppedToJson(
  ClinicMessagingStopped instance,
) => <String, dynamic>{
  'messaging': instance.messaging,
  'movedToTasks': instance.movedToTasks,
};
