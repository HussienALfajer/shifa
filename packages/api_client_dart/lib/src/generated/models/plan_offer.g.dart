// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_offer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanOffer _$PlanOfferFromJson(Map<String, dynamic> json) => PlanOffer(
  documentId: json['documentId'] as String,
  number: json['number'] as DocumentNumber,
  offeredAt: DateTime.parse(json['offeredAt'] as String),
  validUntil: json['validUntil'] as String,
);

Map<String, dynamic> _$PlanOfferToJson(PlanOffer instance) => <String, dynamic>{
  'documentId': instance.documentId,
  'number': instance.number,
  'offeredAt': instance.offeredAt.toIso8601String(),
  'validUntil': instance.validUntil,
};
