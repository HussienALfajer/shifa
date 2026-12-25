// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_hold_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateHoldRequest _$CreateHoldRequestFromJson(Map<String, dynamic> json) =>
    CreateHoldRequest(
      address: json['address'] as String,
      doctorSlug: json['doctorSlug'] as String,
      typeId: json['typeId'] as String,
      branch: json['branch'] as String?,
      queue: json['queue'] == null
          ? null
          : HoldQueue.fromJson(json['queue'] as Map<String, dynamic>),
      startsAt: json['startsAt'] == null
          ? null
          : DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$CreateHoldRequestToJson(CreateHoldRequest instance) =>
    <String, dynamic>{
      'address': instance.address,
      'branch': ?instance.branch,
      'doctorSlug': instance.doctorSlug,
      'queue': ?instance.queue,
      'startsAt': ?instance.startsAt?.toIso8601String(),
      'typeId': instance.typeId,
    };
