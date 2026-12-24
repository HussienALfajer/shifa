// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_now.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenNow _$OpenNowFromJson(Map<String, dynamic> json) =>
    OpenNow(until: DateTime.parse(json['until'] as String));

Map<String, dynamic> _$OpenNowToJson(OpenNow instance) => <String, dynamic>{
  'until': instance.until.toIso8601String(),
};
