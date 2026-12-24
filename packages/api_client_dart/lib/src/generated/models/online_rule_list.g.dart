// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_rule_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineRuleList _$OnlineRuleListFromJson(Map<String, dynamic> json) =>
    OnlineRuleList(
      items: (json['items'] as List<dynamic>)
          .map((e) => OnlineRule.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OnlineRuleListToJson(OnlineRuleList instance) =>
    <String, dynamic>{'items': instance.items};
