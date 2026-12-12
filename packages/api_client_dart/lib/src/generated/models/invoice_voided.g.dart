// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_voided.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceVoided _$InvoiceVoidedFromJson(Map<String, dynamic> json) =>
    InvoiceVoided(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      note: json['note'] as String?,
      reasonCode: $enumDecode(_$VoidReasonCodeEnumMap, json['reasonCode']),
      replacedById: json['replacedById'] as String?,
    );

Map<String, dynamic> _$InvoiceVoidedToJson(InvoiceVoided instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'note': instance.note,
      'reasonCode': instance.reasonCode,
      'replacedById': instance.replacedById,
    };

const _$VoidReasonCodeEnumMap = {
  VoidReasonCode.wrongService: 'wrong_service',
  VoidReasonCode.wrongPatient: 'wrong_patient',
  VoidReasonCode.wrongDoctor: 'wrong_doctor',
  VoidReasonCode.duplicate: 'duplicate',
  VoidReasonCode.other: 'other',
};
