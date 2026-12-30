// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_plan_answers.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomePlanAnswers _$HomePlanAnswersFromJson(Map<String, dynamic> json) =>
    HomePlanAnswers(
      branches: (json['branches'] as List<dynamic>)
          .map((e) => HomeItemBranch.fromJson(e as Map<String, dynamic>))
          .toList(),
      count: (json['count'] as num).toInt(),
      nextBooked: json['nextBooked'] == null
          ? null
          : DateTime.parse(json['nextBooked'] as String),
      oldestAt: DateTime.parse(json['oldestAt'] as String),
      takesBack: (json['takesBack'] as num).toInt(),
    );

Map<String, dynamic> _$HomePlanAnswersToJson(HomePlanAnswers instance) =>
    <String, dynamic>{
      'branches': instance.branches,
      'count': instance.count,
      'nextBooked': instance.nextBooked?.toIso8601String(),
      'oldestAt': instance.oldestAt.toIso8601String(),
      'takesBack': instance.takesBack,
    };
