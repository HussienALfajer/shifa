// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_approval.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionApproval _$SessionApprovalFromJson(Map<String, dynamic> json) =>
    SessionApproval(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      note: json['note'] as String,
    );

Map<String, dynamic> _$SessionApprovalToJson(SessionApproval instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'note': instance.note,
    };
