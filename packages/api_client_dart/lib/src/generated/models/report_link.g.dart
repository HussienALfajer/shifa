// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportLink _$ReportLinkFromJson(Map<String, dynamic> json) => ReportLink(
  id: json['id'] as String,
  kind: $enumDecode(_$ReportLinkKindEnumMap, json['kind']),
);

Map<String, dynamic> _$ReportLinkToJson(ReportLink instance) =>
    <String, dynamic>{'id': instance.id, 'kind': instance.kind};

const _$ReportLinkKindEnumMap = {
  ReportLinkKind.invoice: 'invoice',
  ReportLinkKind.receipt: 'receipt',
  ReportLinkKind.appointment: 'appointment',
  ReportLinkKind.session: 'session',
  ReportLinkKind.patient: 'patient',
  ReportLinkKind.expense: 'expense',
};
