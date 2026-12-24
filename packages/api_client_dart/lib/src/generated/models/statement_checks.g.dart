// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_checks.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementChecks _$StatementChecksFromJson(Map<String, dynamic> json) =>
    StatementChecks(
      matchesReport: json['matchesReport'] as bool,
      missingLabCost: (json['missingLabCost'] as List<dynamic>)
          .map((e) => StatementMissingLab.fromJson(e as Map<String, dynamic>))
          .toList(),
      openSessions: (json['openSessions'] as List<dynamic>)
          .map((e) => StatementOpenSession.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$StatementChecksToJson(StatementChecks instance) =>
    <String, dynamic>{
      'matchesReport': instance.matchesReport,
      'missingLabCost': instance.missingLabCost,
      'openSessions': instance.openSessions,
    };
