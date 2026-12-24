// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_report_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddReportRequest _$AddReportRequestFromJson(Map<String, dynamic> json) =>
    AddReportRequest(
      commandId: json['commandId'] as String,
      kind: $enumDecode(_$ReportKindEnumMap, json['kind']),
      replacesDocumentId: json['replacesDocumentId'] as String?,
      visitId: json['visitId'] as String?,
    );

Map<String, dynamic> _$AddReportRequestToJson(AddReportRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'kind': instance.kind,
      'replacesDocumentId': ?instance.replacesDocumentId,
      'visitId': ?instance.visitId,
    };

const _$ReportKindEnumMap = {
  ReportKind.sickLeave: 'sick_leave',
  ReportKind.medicalReport: 'medical_report',
  ReportKind.referral: 'referral',
};
