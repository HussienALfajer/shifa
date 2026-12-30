// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'applied_tooth_charge.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppliedToothCharge _$AppliedToothChargeFromJson(Map<String, dynamic> json) =>
    AppliedToothCharge(
      how: $enumDecode(_$ToothChargeHowEnumMap, json['how']),
      invoiceId: json['invoiceId'] as String?,
      lineId: json['lineId'] as String?,
      planItemId: json['planItemId'] as String?,
      amount: json['amount'] == null
          ? null
          : Money.fromJson(json['amount'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AppliedToothChargeToJson(AppliedToothCharge instance) =>
    <String, dynamic>{
      'amount': ?instance.amount,
      'how': instance.how,
      'invoiceId': instance.invoiceId,
      'lineId': instance.lineId,
      'planItemId': instance.planItemId,
    };

const _$ToothChargeHowEnumMap = {
  ToothChargeHow.added: 'added',
  ToothChargeHow.inAgreement: 'in_agreement',
  ToothChargeHow.free: 'free',
  ToothChargeHow.waitsForPrice: 'waits_for_price',
  ToothChargeHow.waitsForReview: 'waits_for_review',
  ToothChargeHow.lineRemoved: 'line_removed',
};
