// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ticket.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Ticket _$TicketFromJson(Map<String, dynamic> json) => Ticket(
  ahead: (json['ahead'] as num?)?.toInt(),
  branchName: json['branchName'] as String,
  clinicName: json['clinicName'] as String,
  copy: json['copy'] as bool,
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  label: json['label'] as String,
  optIn: json['optIn'] == null
      ? null
      : OptInInvite.fromJson(json['optIn'] as Map<String, dynamic>),
  printedAt: DateTime.parse(json['printedAt'] as String),
  provisional: json['provisional'] as bool,
  ticketNumber: (json['ticketNumber'] as num).toInt(),
  url: json['url'] as String,
  width: $enumDecode(_$QueueTicketWidthEnumMap, json['width']),
);

Map<String, dynamic> _$TicketToJson(Ticket instance) => <String, dynamic>{
  'ahead': instance.ahead,
  'branchName': instance.branchName,
  'clinicName': instance.clinicName,
  'copy': instance.copy,
  'expectedAt': instance.expectedAt?.toIso8601String(),
  'label': instance.label,
  'optIn': instance.optIn,
  'printedAt': instance.printedAt.toIso8601String(),
  'provisional': instance.provisional,
  'ticketNumber': instance.ticketNumber,
  'url': instance.url,
  'width': instance.width,
};

const _$QueueTicketWidthEnumMap = {
  QueueTicketWidth.value58: '58',
  QueueTicketWidth.value80: '80',
};
