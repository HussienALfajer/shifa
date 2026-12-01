// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_branch_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueBranchSettings _$QueueBranchSettingsFromJson(Map<String, dynamic> json) =>
    QueueBranchSettings(
      ticketLabel: $enumDecode(_$QueueTicketLabelEnumMap, json['ticketLabel']),
      ticketWidth: $enumDecode(_$QueueTicketWidthEnumMap, json['ticketWidth']),
    );

Map<String, dynamic> _$QueueBranchSettingsToJson(
  QueueBranchSettings instance,
) => <String, dynamic>{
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
