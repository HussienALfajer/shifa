// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_coverage.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportCoverage _$ReportCoverageFromJson(Map<String, dynamic> json) =>
    ReportCoverage(
      branches: (json['branches'] as num).toInt(),
      ofBranches: (json['ofBranches'] as num).toInt(),
    );

Map<String, dynamic> _$ReportCoverageToJson(ReportCoverage instance) =>
    <String, dynamic>{
      'branches': instance.branches,
      'ofBranches': instance.ofBranches,
    };
