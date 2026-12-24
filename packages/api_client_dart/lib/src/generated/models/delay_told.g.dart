// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delay_told.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DelayTold _$DelayToldFromJson(Map<String, dynamic> json) => DelayTold(
  automatic: (json['automatic'] as num).toInt(),
  call: (json['call'] as num).toInt(),
  callList: (json['callList'] as List<dynamic>)
      .map((e) => DelayCall.fromJson(e as Map<String, dynamic>))
      .toList(),
  manual: (json['manual'] as num).toInt(),
);

Map<String, dynamic> _$DelayToldToJson(DelayTold instance) => <String, dynamic>{
  'automatic': instance.automatic,
  'call': instance.call,
  'callList': instance.callList,
  'manual': instance.manual,
};
