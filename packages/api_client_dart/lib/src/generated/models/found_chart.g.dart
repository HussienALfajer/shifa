// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'found_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FoundChart _$FoundChartFromJson(Map<String, dynamic> json) => FoundChart(
  clinicName: json['clinicName'] as String,
  clinicPhone: json['clinicPhone'] as String?,
  givenName: json['givenName'] as String,
  id: json['id'] as String,
  state: $enumDecode(_$FoundChartStateEnumMap, json['state']),
  triesLeft: (json['triesLeft'] as num).toInt(),
);

Map<String, dynamic> _$FoundChartToJson(FoundChart instance) =>
    <String, dynamic>{
      'clinicName': instance.clinicName,
      'clinicPhone': instance.clinicPhone,
      'givenName': instance.givenName,
      'id': instance.id,
      'state': instance.state,
      'triesLeft': instance.triesLeft,
    };

const _$FoundChartStateEnumMap = {
  FoundChartState.free: 'free',
  FoundChartState.linked: 'linked',
  FoundChartState.receptionNeeded: 'reception_needed',
};
