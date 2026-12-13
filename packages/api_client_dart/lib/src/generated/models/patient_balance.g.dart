// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_balance.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientBalance _$PatientBalanceFromJson(Map<String, dynamic> json) =>
    PatientBalance(
      approxTotalBase: json['approxTotalBase'] == null
          ? null
          : Money.fromJson(json['approxTotalBase'] as Map<String, dynamic>),
      credit: PatientCredit.fromJson(json['credit'] as Map<String, dynamic>),
      hasInvoices: json['hasInvoices'] as bool,
      nextInstallment: json['nextInstallment'] == null
          ? null
          : NextInstallment.fromJson(
              json['nextInstallment'] as Map<String, dynamic>,
            ),
      openInvoices: (json['openInvoices'] as List<dynamic>)
          .map((e) => OpenInvoiceItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      owes: (json['owes'] as List<dynamic>)
          .map((e) => OwedAmount.fromJson(e as Map<String, dynamic>))
          .toList(),
      patientId: json['patientId'] as String,
    );

Map<String, dynamic> _$PatientBalanceToJson(PatientBalance instance) =>
    <String, dynamic>{
      'approxTotalBase': instance.approxTotalBase,
      'credit': instance.credit,
      'hasInvoices': instance.hasInvoices,
      'nextInstallment': instance.nextInstallment,
      'openInvoices': instance.openInvoices,
      'owes': instance.owes,
      'patientId': instance.patientId,
    };
