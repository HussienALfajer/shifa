// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancel_document_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelDocumentRequest _$CancelDocumentRequestFromJson(
  Map<String, dynamic> json,
) => CancelDocumentRequest(
  commandId: json['commandId'] as String,
  endMedications: json['endMedications'] as bool,
  note: json['note'] as String?,
  reasonKey: $enumDecode(_$DocumentCancelReasonEnumMap, json['reasonKey']),
  replace: json['replace'] as bool,
);

Map<String, dynamic> _$CancelDocumentRequestToJson(
  CancelDocumentRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'endMedications': instance.endMedications,
  'note': instance.note,
  'reasonKey': instance.reasonKey,
  'replace': instance.replace,
};

const _$DocumentCancelReasonEnumMap = {
  DocumentCancelReason.wrongContent: 'wrong_content',
  DocumentCancelReason.wrongDates: 'wrong_dates',
  DocumentCancelReason.wrongPatient: 'wrong_patient',
  DocumentCancelReason.other: 'other',
};
