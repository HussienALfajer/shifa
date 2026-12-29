// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_draft.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanDraft _$PlanDraftFromJson(Map<String, dynamic> json) => PlanDraft(
  discountReasonCode: $enumDecodeNullable(
    _$DiscountReasonCodeEnumMap,
    json['discountReasonCode'],
  ),
  items: (json['items'] as List<dynamic>)
      .map((e) => PlanItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  phases: (json['phases'] as List<dynamic>)
      .map((e) => PlanDraftPhase.fromJson(e as Map<String, dynamic>))
      .toList(),
  totalDiscounts: (json['totalDiscounts'] as List<dynamic>?)
      ?.map((e) => PlanTotalDiscount.fromJson(e as Map<String, dynamic>))
      .toList(),
  totals: (json['totals'] as List<dynamic>?)
      ?.map((e) => PlanTotal.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PlanDraftToJson(PlanDraft instance) => <String, dynamic>{
  'discountReasonCode': instance.discountReasonCode,
  'items': instance.items,
  'phases': instance.phases,
  'totalDiscounts': ?instance.totalDiscounts,
  'totals': ?instance.totals,
};

const _$DiscountReasonCodeEnumMap = {
  DiscountReasonCode.humanitarian: 'humanitarian',
  DiscountReasonCode.relativeOrStaff: 'relative_or_staff',
  DiscountReasonCode.priceCorrection: 'price_correction',
  DiscountReasonCode.other: 'other',
};
