// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'seen_price.dart';

part 'offer_plan_request.g.dart';

@JsonSerializable()
class OfferPlanRequest {
  const OfferPlanRequest({
    required this.commandId,
    required this.expectVersion,
    required this.seen,
    required this.validUntil,
  });

  factory OfferPlanRequest.fromJson(Map<String, Object?> json) =>
      _$OfferPlanRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final List<SeenPrice> seen;
  final String validUntil;

  Map<String, Object?> toJson() => _$OfferPlanRequestToJson(this);
}
