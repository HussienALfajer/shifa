// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'today_document.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TodayDocument _$TodayDocumentFromJson(Map<String, dynamic> json) =>
    TodayDocument(
      cancelledAfterPrint: json['cancelledAfterPrint'] as bool,
      cancelledAt: json['cancelledAt'] == null
          ? null
          : DateTime.parse(json['cancelledAt'] as String),
      doctorName: json['doctorName'] as String,
      id: json['id'] as String,
      issuedAt: DateTime.parse(json['issuedAt'] as String),
      kind: $enumDecode(_$DocumentKindEnumMap, json['kind']),
      number: json['number'] as DocumentNumber,
      patient: TodayPatient.fromJson(json['patient'] as Map<String, dynamic>),
      printed: json['printed'] as bool,
      recoveredAt: json['recoveredAt'] == null
          ? null
          : DateTime.parse(json['recoveredAt'] as String),
    );

Map<String, dynamic> _$TodayDocumentToJson(TodayDocument instance) =>
    <String, dynamic>{
      'cancelledAfterPrint': instance.cancelledAfterPrint,
      'cancelledAt': instance.cancelledAt?.toIso8601String(),
      'doctorName': instance.doctorName,
      'id': instance.id,
      'issuedAt': instance.issuedAt.toIso8601String(),
      'kind': instance.kind,
      'number': instance.number,
      'patient': instance.patient,
      'printed': instance.printed,
      'recoveredAt': instance.recoveredAt?.toIso8601String(),
    };

const _$DocumentKindEnumMap = {
  DocumentKind.prescription: 'prescription',
  DocumentKind.sickLeave: 'sick_leave',
  DocumentKind.medicalReport: 'medical_report',
  DocumentKind.referral: 'referral',
  DocumentKind.dentalChart: 'dental_chart',
  DocumentKind.dentalOffer: 'dental_offer',
  DocumentKind.dentalConsent: 'dental_consent',
};
