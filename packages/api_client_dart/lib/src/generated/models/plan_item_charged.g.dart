// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_item_charged.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanItemCharged _$PlanItemChargedFromJson(Map<String, dynamic> json) =>
    PlanItemCharged(
      by: $enumDecode(_$PlanItemChargedByEnumMap, json['by']),
      invoiceId: json['invoiceId'] as String,
    );

Map<String, dynamic> _$PlanItemChargedToJson(PlanItemCharged instance) =>
    <String, dynamic>{'by': instance.by, 'invoiceId': instance.invoiceId};

const _$PlanItemChargedByEnumMap = {
  PlanItemChargedBy.visit: 'visit',
  PlanItemChargedBy.agreement: 'agreement',
};
