// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_cancelled.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentCancelled _$DocumentCancelledFromJson(Map<String, dynamic> json) =>
    DocumentCancelled(
      at: DateTime.parse(json['at'] as String),
      note: json['note'] as String?,
      reasonKey: $enumDecode(_$DocumentCancelReasonEnumMap, json['reasonKey']),
    );

Map<String, dynamic> _$DocumentCancelledToJson(DocumentCancelled instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'note': instance.note,
      'reasonKey': instance.reasonKey,
    };

const _$DocumentCancelReasonEnumMap = {
  DocumentCancelReason.wrongContent: 'wrong_content',
  DocumentCancelReason.wrongDates: 'wrong_dates',
  DocumentCancelReason.wrongPatient: 'wrong_patient',
  DocumentCancelReason.other: 'other',
};
