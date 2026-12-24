// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_approval.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementApproval _$StatementApprovalFromJson(Map<String, dynamic> json) =>
    StatementApproval(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
    );

Map<String, dynamic> _$StatementApprovalToJson(StatementApproval instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
    };
