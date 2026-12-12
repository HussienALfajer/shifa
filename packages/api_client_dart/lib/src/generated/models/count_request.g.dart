// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'count_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CountRequest _$CountRequestFromJson(Map<String, dynamic> json) => CountRequest(
  commandId: json['commandId'] as String,
  counts: (json['counts'] as List<dynamic>)
      .map((e) => CountCurrencyInput.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$CountRequestToJson(CountRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'counts': instance.counts,
    };
