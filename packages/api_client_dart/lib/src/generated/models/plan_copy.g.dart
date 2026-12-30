// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_copy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanCopy _$PlanCopyFromJson(Map<String, dynamic> json) => PlanCopy(
  again: json['again'] as bool,
  answersVersion: (json['answersVersion'] as num).toInt(),
  clinicName: json['clinicName'] as String,
  doctorName: json['doctorName'] as String,
  items: (json['items'] as List<dynamic>)
      .map((e) => PlanCopyItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  mayAnswer: json['mayAnswer'] as bool,
  offerNumber: json['offerNumber'] as DocumentNumber,
  phases: (json['phases'] as List<dynamic>)
      .map((e) => PlanPhase.fromJson(e as Map<String, dynamic>))
      .toList(),
  state: $enumDecode(_$PlanCopyStateEnumMap, json['state']),
  totals: (json['totals'] as List<dynamic>)
      .map((e) => PlanCopyTotal.fromJson(e as Map<String, dynamic>))
      .toList(),
  validUntil: json['validUntil'] as String,
  whyNot: $enumDecodeNullable(_$PlanCopyWhyNotEnumMap, json['whyNot']),
);

Map<String, dynamic> _$PlanCopyToJson(PlanCopy instance) => <String, dynamic>{
  'again': instance.again,
  'answersVersion': instance.answersVersion,
  'clinicName': instance.clinicName,
  'doctorName': instance.doctorName,
  'items': instance.items,
  'mayAnswer': instance.mayAnswer,
  'offerNumber': instance.offerNumber,
  'phases': instance.phases,
  'state': instance.state,
  'totals': instance.totals,
  'validUntil': instance.validUntil,
  'whyNot': instance.whyNot,
};

const _$PlanCopyStateEnumMap = {
  PlanCopyState.open: 'open',
  PlanCopyState.answered: 'answered',
  PlanCopyState.completed: 'completed',
  PlanCopyState.expired: 'expired',
  PlanCopyState.newerNotSent: 'newer_not_sent',
  PlanCopyState.stopped: 'stopped',
};

const _$PlanCopyWhyNotEnumMap = {
  PlanCopyWhyNot.otherAdult: 'other_adult',
  PlanCopyWhyNot.guardianNeeded: 'guardian_needed',
  PlanCopyWhyNot.phoneUnproven: 'phone_unproven',
  PlanCopyWhyNot.callClinic: 'call_clinic',
  PlanCopyWhyNot.expired: 'expired',
  PlanCopyWhyNot.newerNotSent: 'newer_not_sent',
  PlanCopyWhyNot.stopped: 'stopped',
};
