// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_installment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportInstallment _$ReportInstallmentFromJson(Map<String, dynamic> json) =>
    ReportInstallment(
      id: json['id'] as String,
      lastCall: json['lastCall'] == null
          ? null
          : InstallmentCall.fromJson(json['lastCall'] as Map<String, dynamic>),
      overdueDays: (json['overdueDays'] as num).toInt(),
      phone: json['phone'] as String,
    );

Map<String, dynamic> _$ReportInstallmentToJson(ReportInstallment instance) =>
    <String, dynamic>{
      'id': instance.id,
      'lastCall': instance.lastCall,
      'overdueDays': instance.overdueDays,
      'phone': instance.phone,
    };
