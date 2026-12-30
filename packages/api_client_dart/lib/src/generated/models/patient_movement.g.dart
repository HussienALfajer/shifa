// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_movement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientMovement _$PatientMovementFromJson(Map<String, dynamic> json) =>
    PatientMovement(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      kind: $enumDecode(_$PatientMovementKindEnumMap, json['kind']),
      number: json['number'] as String?,
      ref: json['ref'] as String,
    );

Map<String, dynamic> _$PatientMovementToJson(PatientMovement instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'kind': instance.kind,
      'number': instance.number,
      'ref': instance.ref,
    };

const _$PatientMovementKindEnumMap = {
  PatientMovementKind.invoice: 'invoice',
  PatientMovementKind.receipt: 'receipt',
  PatientMovementKind.deposit: 'deposit',
  PatientMovementKind.refund: 'refund',
  PatientMovementKind.valueVoid: 'void',
  PatientMovementKind.creditApplied: 'credit_applied',
  PatientMovementKind.reduction: 'reduction',
};
