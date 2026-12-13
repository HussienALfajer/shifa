// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commission_rules.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CommissionRules _$CommissionRulesFromJson(Map<String, dynamic> json) =>
    CommissionRules(
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => CommissionDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$CommissionRulesToJson(CommissionRules instance) =>
    <String, dynamic>{'doctors': instance.doctors};
