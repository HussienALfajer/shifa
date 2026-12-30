// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_copy_mark.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanCopyMark _$PlanCopyMarkFromJson(Map<String, dynamic> json) => PlanCopyMark(
  kind: $enumDecode(_$PlanCopyMarkKindEnumMap, json['kind']),
  was: json['was'] == null
      ? null
      : Money.fromJson(json['was'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PlanCopyMarkToJson(PlanCopyMark instance) =>
    <String, dynamic>{'kind': instance.kind, 'was': instance.was};

const _$PlanCopyMarkKindEnumMap = {
  PlanCopyMarkKind.valueNew: 'new',
  PlanCopyMarkKind.priceChanged: 'price_changed',
};
