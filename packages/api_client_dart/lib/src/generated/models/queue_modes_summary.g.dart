// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_modes_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueModesSummary _$QueueModesSummaryFromJson(Map<String, dynamic> json) =>
    QueueModesSummary(
      modes: (json['modes'] as List<dynamic>)
          .map((e) => $enumDecode(_$ShiftModeEnumMap, e))
          .toList(),
      weekdays: (json['weekdays'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
    );

Map<String, dynamic> _$QueueModesSummaryToJson(QueueModesSummary instance) =>
    <String, dynamic>{'modes': instance.modes, 'weekdays': instance.weekdays};

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
