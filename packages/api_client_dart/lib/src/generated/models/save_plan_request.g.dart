// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SavePlanRequest _$SavePlanRequestFromJson(Map<String, dynamic> json) =>
    SavePlanRequest(
      commandId: json['commandId'] as String,
      discountReasonCode: $enumDecodeNullable(
        _$DiscountReasonCodeEnumMap,
        json['discountReasonCode'],
      ),
      expectVersion: (json['expectVersion'] as num).toInt(),
      items: (json['items'] as List<dynamic>)
          .map((e) => PlanItemInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      name: json['name'] as String,
      phases: (json['phases'] as List<dynamic>)
          .map((e) => PlanDraftPhase.fromJson(e as Map<String, dynamic>))
          .toList(),
      totalDiscounts: (json['totalDiscounts'] as List<dynamic>)
          .map((e) => PlanTotalDiscount.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$SavePlanRequestToJson(SavePlanRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'discountReasonCode': instance.discountReasonCode,
      'expectVersion': instance.expectVersion,
      'items': instance.items,
      'name': instance.name,
      'phases': instance.phases,
      'totalDiscounts': instance.totalDiscounts,
    };

const _$DiscountReasonCodeEnumMap = {
  DiscountReasonCode.humanitarian: 'humanitarian',
  DiscountReasonCode.relativeOrStaff: 'relative_or_staff',
  DiscountReasonCode.priceCorrection: 'price_correction',
  DiscountReasonCode.other: 'other',
};
