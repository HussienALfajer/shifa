// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_patient_credit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflinePatientCredit _$OfflinePatientCreditFromJson(
  Map<String, dynamic> json,
) => OfflinePatientCredit(
  credit: Money.fromJson(json['credit'] as Map<String, dynamic>),
  patientId: json['patientId'] as String,
);

Map<String, dynamic> _$OfflinePatientCreditToJson(
  OfflinePatientCredit instance,
) => <String, dynamic>{
  'credit': instance.credit,
  'patientId': instance.patientId,
};
