// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_credit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientCredit _$PatientCreditFromJson(Map<String, dynamic> json) =>
    PatientCredit(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      equivalents: Equivalents.fromJson(
        json['equivalents'] as Map<String, dynamic>,
      ),
      since: json['since'] == null
          ? null
          : DateTime.parse(json['since'] as String),
    );

Map<String, dynamic> _$PatientCreditToJson(PatientCredit instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'equivalents': instance.equivalents,
      'since': instance.since?.toIso8601String(),
    };
