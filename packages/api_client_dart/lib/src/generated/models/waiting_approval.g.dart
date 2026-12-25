// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'waiting_approval.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WaitingApproval _$WaitingApprovalFromJson(Map<String, dynamic> json) =>
    WaitingApproval(
      decideBy: DateTime.parse(json['decideBy'] as String),
      moveOf: json['moveOf'] as String?,
    );

Map<String, dynamic> _$WaitingApprovalToJson(WaitingApproval instance) =>
    <String, dynamic>{
      'decideBy': instance.decideBy.toIso8601String(),
      'moveOf': instance.moveOf,
    };
