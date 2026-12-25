// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'web_deletion_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WebDeletionRequest _$WebDeletionRequestFromJson(Map<String, dynamic> json) =>
    WebDeletionRequest(
      phone: json['phone'] as String,
      way: $enumDecodeNullable(_$ProofWayEnumMap, json['way']),
    );

Map<String, dynamic> _$WebDeletionRequestToJson(WebDeletionRequest instance) =>
    <String, dynamic>{'phone': instance.phone, 'way': ?instance.way};

const _$ProofWayEnumMap = {ProofWay.reception: 'reception'};
