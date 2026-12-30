// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskPlan _$DeskPlanFromJson(Map<String, dynamic> json) => DeskPlan(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$PlanActionEnumMap, e))
      .toList(),
  answered: json['answered'] == null
      ? null
      : DeskAnswer.fromJson(json['answered'] as Map<String, dynamic>),
  answersVersion: (json['answersVersion'] as num).toInt(),
  branchId: json['branchId'] as String,
  dentistMemberId: json['dentistMemberId'] as String?,
  dentistName: json['dentistName'] as String,
  documentId: json['documentId'] as String,
  id: json['id'] as String,
  items: (json['items'] as List<dynamic>)
      .map((e) => DeskItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
  offerNumber: json['offerNumber'] as DocumentNumber,
  phases: (json['phases'] as List<dynamic>)
      .map((e) => PlanPhase.fromJson(e as Map<String, dynamic>))
      .toList(),
  state: $enumDecode(_$PlanStateEnumMap, json['state']),
  validUntil: json['validUntil'] as String,
  version: (json['version'] as num).toInt(),
  totals: (json['totals'] as List<dynamic>?)
      ?.map((e) => PlanTotal.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$DeskPlanToJson(DeskPlan instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'answered': instance.answered,
  'answersVersion': instance.answersVersion,
  'branchId': instance.branchId,
  'dentistMemberId': instance.dentistMemberId,
  'dentistName': instance.dentistName,
  'documentId': instance.documentId,
  'id': instance.id,
  'items': instance.items,
  'name': instance.name,
  'offerNumber': instance.offerNumber,
  'phases': instance.phases,
  'state': instance.state,
  'totals': ?instance.totals,
  'validUntil': instance.validUntil,
  'version': instance.version,
};

const _$PlanActionEnumMap = {
  PlanAction.write: 'write',
  PlanAction.offer: 'offer',
  PlanAction.answer: 'answer',
  PlanAction.send: 'send',
  PlanAction.stop: 'stop',
  PlanAction.takeOver: 'take_over',
  PlanAction.agree: 'agree',
  PlanAction.reduce: 'reduce',
};

const _$PlanStateEnumMap = {
  PlanState.draft: 'draft',
  PlanState.offered: 'offered',
  PlanState.accepted: 'accepted',
  PlanState.valuePart: 'part',
  PlanState.declined: 'declined',
  PlanState.expired: 'expired',
  PlanState.completed: 'completed',
  PlanState.stopped: 'stopped',
};
