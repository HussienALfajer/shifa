// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'link_found_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LinkFoundChart _$LinkFoundChartFromJson(Map<String, dynamic> json) =>
    LinkFoundChart(
      birthYear: (json['birthYear'] as num).toInt(),
      commandId: json['commandId'] as String,
      personId: json['personId'] as String,
    );

Map<String, dynamic> _$LinkFoundChartToJson(LinkFoundChart instance) =>
    <String, dynamic>{
      'birthYear': instance.birthYear,
      'commandId': instance.commandId,
      'personId': instance.personId,
    };
