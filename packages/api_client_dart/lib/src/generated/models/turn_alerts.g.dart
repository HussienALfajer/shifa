// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'turn_alerts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TurnAlerts _$TurnAlertsFromJson(Map<String, dynamic> json) => TurnAlerts(
  near: (json['near'] as num?)?.toInt(),
  travelMinutes: (json['travelMinutes'] as num?)?.toInt(),
);

Map<String, dynamic> _$TurnAlertsToJson(TurnAlerts instance) =>
    <String, dynamic>{
      'near': instance.near,
      'travelMinutes': instance.travelMinutes,
    };
