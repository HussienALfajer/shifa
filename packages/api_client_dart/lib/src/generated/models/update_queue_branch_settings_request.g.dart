// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_queue_branch_settings_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateQueueBranchSettingsRequest _$UpdateQueueBranchSettingsRequestFromJson(
  Map<String, dynamic> json,
) => UpdateQueueBranchSettingsRequest(
  expectedUpdatedAt: json['expectedUpdatedAt'] == null
      ? null
      : DateTime.parse(json['expectedUpdatedAt'] as String),
  ticketLabel: $enumDecode(_$QueueTicketLabelEnumMap, json['ticketLabel']),
  ticketWidth: $enumDecode(_$QueueTicketWidthEnumMap, json['ticketWidth']),
);

Map<String, dynamic> _$UpdateQueueBranchSettingsRequestToJson(
  UpdateQueueBranchSettingsRequest instance,
) => <String, dynamic>{
  'expectedUpdatedAt': instance.expectedUpdatedAt?.toIso8601String(),
  'ticketLabel': instance.ticketLabel,
  'ticketWidth': instance.ticketWidth,
};

const _$QueueTicketLabelEnumMap = {
  QueueTicketLabel.doctorAndRoom: 'doctor_and_room',
  QueueTicketLabel.room: 'room',
};

const _$QueueTicketWidthEnumMap = {
  QueueTicketWidth.value58: '58',
  QueueTicketWidth.value80: '80',
};
