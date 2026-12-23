// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sign_visit_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SignVisitRequest _$SignVisitRequestFromJson(Map<String, dynamic> json) =>
    SignVisitRequest(
      expectServices: json['expectServices'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$SignVisitRequestToJson(SignVisitRequest instance) =>
    <String, dynamic>{
      'expectServices': instance.expectServices,
      'expectVersion': instance.expectVersion,
    };
