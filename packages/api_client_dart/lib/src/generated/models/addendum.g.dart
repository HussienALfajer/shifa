// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'addendum.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Addendum _$AddendumFromJson(Map<String, dynamic> json) => Addendum(
  at: DateTime.parse(json['at'] as String),
  author: AddendumAuthor.fromJson(json['author'] as Map<String, dynamic>),
  id: json['id'] as String,
  linkId: json['linkId'] as String?,
  otherReason: json['otherReason'] as String?,
  reason: $enumDecode(_$AddendumReasonEnumMap, json['reason']),
  text: json['text'] as String,
);

Map<String, dynamic> _$AddendumToJson(Addendum instance) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'author': instance.author,
  'id': instance.id,
  'linkId': instance.linkId,
  'otherReason': instance.otherReason,
  'reason': instance.reason,
  'text': instance.text,
};

const _$AddendumReasonEnumMap = {
  AddendumReason.correction: 'correction',
  AddendumReason.lateEntry: 'late_entry',
  AddendumReason.result: 'result',
  AddendumReason.other: 'other',
};
