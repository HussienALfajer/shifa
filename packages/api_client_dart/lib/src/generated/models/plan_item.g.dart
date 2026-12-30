// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanItem _$PlanItemFromJson(Map<String, dynamic> json) => PlanItem(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$PlanItemActionEnumMap, e))
      .toList(),
  appointment: json['appointment'] == null
      ? null
      : PlanItemBooking.fromJson(json['appointment'] as Map<String, dynamic>),
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  charged: json['charged'] == null
      ? null
      : PlanItemCharged.fromJson(json['charged'] as Map<String, dynamic>),
  choice: json['choice'] == null
      ? null
      : PlanChoice.fromJson(json['choice'] as Map<String, dynamic>),
  consent: json['consent'] == null
      ? null
      : PlanItemConsent.fromJson(json['consent'] as Map<String, dynamic>),
  count: (json['count'] as num).toInt(),
  doneOn: json['doneOn'] as String?,
  id: json['id'] as String,
  minutes: (json['minutes'] as num).toInt(),
  name: json['name'] as String,
  per: $enumDecode(_$TreatmentPerEnumMap, json['per']),
  phase: (json['phase'] as num).toInt(),
  plain: json['plain'] as String,
  recordIds: (json['recordIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  serviceId: json['serviceId'] as String,
  state: $enumDecode(_$PlanItemStateEnumMap, json['state']),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
  unaccepted: json['unaccepted'] as bool,
  discount: json['discount'] == null
      ? null
      : InvoiceDiscount.fromJson(json['discount'] as Map<String, dynamic>),
  net: json['net'] == null
      ? null
      : Money.fromJson(json['net'] as Map<String, dynamic>),
  partValue: json['part'] == null
      ? null
      : Money.fromJson(json['part'] as Map<String, dynamic>),
  priceSource: $enumDecodeNullable(
    _$ServicePriceSourceEnumMap,
    json['priceSource'],
  ),
  unitPrice: json['unitPrice'] == null
      ? null
      : Money.fromJson(json['unitPrice'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PlanItemToJson(PlanItem instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'appointment': instance.appointment,
  'area': instance.area,
  'charged': instance.charged,
  'choice': instance.choice,
  'consent': instance.consent,
  'count': instance.count,
  'discount': ?instance.discount,
  'doneOn': instance.doneOn,
  'id': instance.id,
  'minutes': instance.minutes,
  'name': instance.name,
  'net': ?instance.net,
  'part': ?instance.partValue,
  'per': instance.per,
  'phase': instance.phase,
  'plain': instance.plain,
  'priceSource': ?instance.priceSource,
  'recordIds': instance.recordIds,
  'serviceId': instance.serviceId,
  'state': instance.state,
  'teeth': instance.teeth,
  'unaccepted': instance.unaccepted,
  'unitPrice': ?instance.unitPrice,
};

const _$PlanItemActionEnumMap = {
  PlanItemAction.answer: 'answer',
  PlanItemAction.stop: 'stop',
};

const _$MouthAreaEnumMap = {
  MouthArea.mouth: 'mouth',
  MouthArea.upper: 'upper',
  MouthArea.lower: 'lower',
  MouthArea.q1: 'q1',
  MouthArea.q2: 'q2',
  MouthArea.q3: 'q3',
  MouthArea.q4: 'q4',
};

const _$TreatmentPerEnumMap = {
  TreatmentPer.tooth: 'tooth',
  TreatmentPer.unit: 'unit',
  TreatmentPer.quadrant: 'quadrant',
  TreatmentPer.arch: 'arch',
  TreatmentPer.mouth: 'mouth',
  TreatmentPer.visit: 'visit',
};

const _$PlanItemStateEnumMap = {
  PlanItemState.draft: 'draft',
  PlanItemState.offered: 'offered',
  PlanItemState.accepted: 'accepted',
  PlanItemState.declined: 'declined',
  PlanItemState.expired: 'expired',
  PlanItemState.done: 'done',
  PlanItemState.cancelled: 'cancelled',
  PlanItemState.impossible: 'impossible',
};

const _$ServicePriceSourceEnumMap = {
  ServicePriceSource.branch: 'branch',
  ServicePriceSource.clinic: 'clinic',
};
