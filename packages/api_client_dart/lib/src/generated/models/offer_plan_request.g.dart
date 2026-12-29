// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offer_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfferPlanRequest _$OfferPlanRequestFromJson(Map<String, dynamic> json) =>
    OfferPlanRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      seen: (json['seen'] as List<dynamic>)
          .map((e) => SeenPrice.fromJson(e as Map<String, dynamic>))
          .toList(),
      validUntil: json['validUntil'] as String,
    );

Map<String, dynamic> _$OfferPlanRequestToJson(OfferPlanRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'seen': instance.seen,
      'validUntil': instance.validUntil,
    };
