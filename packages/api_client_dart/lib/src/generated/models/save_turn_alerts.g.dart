// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_turn_alerts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveTurnAlerts _$SaveTurnAlertsFromJson(Map<String, dynamic> json) =>
    SaveTurnAlerts(
      near: json['near'],
      travelMinutes: (json['travelMinutes'] as num?)?.toInt(),
    );

Map<String, dynamic> _$SaveTurnAlertsToJson(SaveTurnAlerts instance) =>
    <String, dynamic>{
      'near': instance.near,
      'travelMinutes': instance.travelMinutes,
    };
