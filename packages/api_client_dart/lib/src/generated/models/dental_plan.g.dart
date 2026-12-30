// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dental_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DentalPlan _$DentalPlanFromJson(Map<String, dynamic> json) => DentalPlan(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$PlanActionEnumMap, e))
      .toList(),
  answers: (json['answers'] as List<dynamic>)
      .map((e) => PlanAnswerRow.fromJson(e as Map<String, dynamic>))
      .toList(),
  answersVersion: (json['answersVersion'] as num).toInt(),
  app: PlanRelease.fromJson(json['app'] as Map<String, dynamic>),
  branchId: json['branchId'] as String,
  dentist: PlanDentist.fromJson(json['dentist'] as Map<String, dynamic>),
  discountReasonCode: $enumDecodeNullable(
    _$DiscountReasonCodeEnumMap,
    json['discountReasonCode'],
  ),
  draftOf: json['draftOf'] == null
      ? null
      : PlanDraft.fromJson(json['draftOf'] as Map<String, dynamic>),
  id: json['id'] as String,
  items: (json['items'] as List<dynamic>)
      .map((e) => PlanItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
  offer: json['offer'] == null
      ? null
      : PlanOffer.fromJson(json['offer'] as Map<String, dynamic>),
  phases: (json['phases'] as List<dynamic>)
      .map((e) => PlanPhase.fromJson(e as Map<String, dynamic>))
      .toList(),
  renewal: json['renewal'] == null
      ? null
      : PlanDraft.fromJson(json['renewal'] as Map<String, dynamic>),
  state: $enumDecode(_$PlanStateEnumMap, json['state']),
  stopped: json['stopped'] == null
      ? null
      : PlanStopped.fromJson(json['stopped'] as Map<String, dynamic>),
  version: (json['version'] as num).toInt(),
  totalDiscounts: (json['totalDiscounts'] as List<dynamic>?)
      ?.map((e) => PlanTotalDiscount.fromJson(e as Map<String, dynamic>))
      .toList(),
  totals: (json['totals'] as List<dynamic>?)
      ?.map((e) => PlanTotal.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$DentalPlanToJson(DentalPlan instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'answers': instance.answers,
      'answersVersion': instance.answersVersion,
      'app': instance.app,
      'branchId': instance.branchId,
      'dentist': instance.dentist,
      'discountReasonCode': instance.discountReasonCode,
      'draftOf': instance.draftOf,
      'id': instance.id,
      'items': instance.items,
      'name': instance.name,
      'offer': instance.offer,
      'phases': instance.phases,
      'renewal': instance.renewal,
      'state': instance.state,
      'stopped': instance.stopped,
      'totalDiscounts': ?instance.totalDiscounts,
      'totals': ?instance.totals,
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

const _$DiscountReasonCodeEnumMap = {
  DiscountReasonCode.humanitarian: 'humanitarian',
  DiscountReasonCode.relativeOrStaff: 'relative_or_staff',
  DiscountReasonCode.priceCorrection: 'price_correction',
  DiscountReasonCode.other: 'other',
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
