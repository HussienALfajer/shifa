// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_created.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCreated _$OfflineCreatedFromJson(Map<String, dynamic> json) =>
    OfflineCreated(
      appointmentId: json['appointmentId'] as String?,
      invoiceId: json['invoiceId'] as String?,
      patientId: json['patientId'] as String?,
      receiptId: json['receiptId'] as String?,
    );

Map<String, dynamic> _$OfflineCreatedToJson(OfflineCreated instance) =>
    <String, dynamic>{
      'appointmentId': ?instance.appointmentId,
      'invoiceId': ?instance.invoiceId,
      'patientId': ?instance.patientId,
      'receiptId': ?instance.receiptId,
    };
