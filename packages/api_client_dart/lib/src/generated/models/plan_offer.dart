// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';

part 'plan_offer.g.dart';

@JsonSerializable()
class PlanOffer {
  const PlanOffer({
    required this.documentId,
    required this.number,
    required this.offeredAt,
    required this.validUntil,
  });

  factory PlanOffer.fromJson(Map<String, Object?> json) =>
      _$PlanOfferFromJson(json);

  final String documentId;
  final DocumentNumber number;
  final DateTime offeredAt;
  final String validUntil;

  Map<String, Object?> toJson() => _$PlanOfferToJson(this);
}
