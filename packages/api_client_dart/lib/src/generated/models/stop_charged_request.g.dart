// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_charged_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopChargedRequest _$StopChargedRequestFromJson(Map<String, dynamic> json) =>
    StopChargedRequest(
      commandId: json['commandId'] as String,
      excessAs: $enumDecodeNullable(_$ExcessAsEnumMap, json['excessAs']),
      itemIds: (json['itemIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      reason: json['reason'] as String,
      versions: StopVersionsInput.fromJson(
        json['versions'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$StopChargedRequestToJson(StopChargedRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'excessAs': instance.excessAs,
      'itemIds': instance.itemIds,
      'reason': instance.reason,
      'versions': instance.versions,
    };

const _$ExcessAsEnumMap = {
  ExcessAs.refund: 'refund',
  ExcessAs.credit: 'credit',
};
