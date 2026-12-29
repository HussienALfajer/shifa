// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_item_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanItemInput _$PlanItemInputFromJson(Map<String, dynamic> json) =>
    PlanItemInput(
      choice: json['choice'] == null
          ? null
          : PlanChoice.fromJson(json['choice'] as Map<String, dynamic>),
      discount: json['discount'] == null
          ? null
          : DiscountInput.fromJson(json['discount'] as Map<String, dynamic>),
      id: json['id'] as String,
      phase: (json['phase'] as num).toInt(),
      recordIds: (json['recordIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      serviceId: json['serviceId'] as String,
      again: json['again'] as bool?,
      count: (json['count'] as num?)?.toInt(),
    );

Map<String, dynamic> _$PlanItemInputToJson(PlanItemInput instance) =>
    <String, dynamic>{
      'again': ?instance.again,
      'choice': instance.choice,
      'count': ?instance.count,
      'discount': instance.discount,
      'id': instance.id,
      'phase': instance.phase,
      'recordIds': instance.recordIds,
      'serviceId': instance.serviceId,
    };
