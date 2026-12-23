// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unchecked_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UncheckedLine _$UncheckedLineFromJson(Map<String, dynamic> json) =>
    UncheckedLine(
      cause: $enumDecode(_$UncheckedCauseEnumMap, json['cause']),
      lineId: json['lineId'] as String,
    );

Map<String, dynamic> _$UncheckedLineToJson(UncheckedLine instance) =>
    <String, dynamic>{'cause': instance.cause, 'lineId': instance.lineId};

const _$UncheckedCauseEnumMap = {
  UncheckedCause.freeText: 'free_text',
  UncheckedCause.noGroup: 'no_group',
  UncheckedCause.allergyNotRecorded: 'allergy_not_recorded',
  UncheckedCause.listHidden: 'list_hidden',
  UncheckedCause.unknownAgent: 'unknown_agent',
};
