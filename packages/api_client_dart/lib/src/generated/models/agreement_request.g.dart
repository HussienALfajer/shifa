// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'agreement_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AgreementRequest _$AgreementRequestFromJson(Map<String, dynamic> json) =>
    AgreementRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      itemIds: (json['itemIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      perCurrency: (json['perCurrency'] as List<dynamic>)
          .map((e) => AgreementPart.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$AgreementRequestToJson(AgreementRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'itemIds': instance.itemIds,
      'perCurrency': instance.perCurrency,
    };
