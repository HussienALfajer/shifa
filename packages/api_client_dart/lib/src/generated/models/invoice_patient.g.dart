// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_patient.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoicePatient _$InvoicePatientFromJson(Map<String, dynamic> json) =>
    InvoicePatient(
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
    );

Map<String, dynamic> _$InvoicePatientToJson(InvoicePatient instance) =>
    <String, dynamic>{
      'displayName': instance.displayName,
      'fileNumber': instance.fileNumber,
      'id': instance.id,
    };
