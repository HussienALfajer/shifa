// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_addendum_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddAddendumRequest _$AddAddendumRequestFromJson(Map<String, dynamic> json) =>
    AddAddendumRequest(
      commandId: json['commandId'] as String,
      reason: $enumDecode(_$AddendumReasonEnumMap, json['reason']),
      text: json['text'] as String,
      linkId: json['linkId'] as String?,
      otherReason: json['otherReason'] as String?,
    );

Map<String, dynamic> _$AddAddendumRequestToJson(AddAddendumRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'linkId': ?instance.linkId,
      'otherReason': ?instance.otherReason,
      'reason': instance.reason,
      'text': instance.text,
    };

const _$AddendumReasonEnumMap = {
  AddendumReason.correction: 'correction',
  AddendumReason.lateEntry: 'late_entry',
  AddendumReason.result: 'result',
  AddendumReason.other: 'other',
};
