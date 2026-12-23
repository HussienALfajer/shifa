// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'end_history_item_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EndHistoryItemRequest _$EndHistoryItemRequestFromJson(
  Map<String, dynamic> json,
) => EndHistoryItemRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  onValue: json['on'] as String,
  reason: json['reason'] as String,
);

Map<String, dynamic> _$EndHistoryItemRequestToJson(
  EndHistoryItemRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'on': instance.onValue,
  'reason': instance.reason,
};
