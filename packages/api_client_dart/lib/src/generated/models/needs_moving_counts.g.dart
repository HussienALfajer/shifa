// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'needs_moving_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NeedsMovingCounts _$NeedsMovingCountsFromJson(Map<String, dynamic> json) =>
    NeedsMovingCounts(
      byCause: (json['byCause'] as List<dynamic>)
          .map((e) => NeedsMovingCauseCount.fromJson(e as Map<String, dynamic>))
          .toList(),
      byDoctor: (json['byDoctor'] as List<dynamic>)
          .map(
            (e) => NeedsMovingDoctorCount.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      total: (json['total'] as num).toInt(),
    );

Map<String, dynamic> _$NeedsMovingCountsToJson(NeedsMovingCounts instance) =>
    <String, dynamic>{
      'byCause': instance.byCause,
      'byDoctor': instance.byDoctor,
      'total': instance.total,
    };
