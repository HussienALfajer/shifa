// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Home _$HomeFromJson(Map<String, dynamic> json) => Home(
  billing: json['billing'] == null
      ? null
      : HomeBilling.fromJson(json['billing'] as Map<String, dynamic>),
  branchId: json['branchId'] as String?,
  branches: (json['branches'] as List<dynamic>)
      .map((e) => HomeBranch.fromJson(e as Map<String, dynamic>))
      .toList(),
  day: json['day'] as String,
  failed: (json['failed'] as List<dynamic>)
      .map((e) => $enumDecode(_$HomePartEnumMap, e))
      .toList(),
  generatedAt: DateTime.parse(json['generatedAt'] as String),
  main: $enumDecode(_$HomeMainEnumMap, json['main']),
  mine: json['mine'] == null
      ? null
      : HomeQueue.fromJson(json['mine'] as Map<String, dynamic>),
  planAnswers: json['planAnswers'] == null
      ? null
      : HomePlanAnswers.fromJson(json['planAnswers'] as Map<String, dynamic>),
  queue: json['queue'] == null
      ? null
      : HomeQueue.fromJson(json['queue'] as Map<String, dynamic>),
  received: json['received'] as bool,
  second: $enumDecodeNullable(_$HomeSecondEnumMap, json['second']),
  setup: json['setup'] == null
      ? null
      : HomeSetup.fromJson(json['setup'] as Map<String, dynamic>),
  timeZone: json['timeZone'] as String,
  waiting: (json['waiting'] as List<dynamic>)
      .map((e) => HomeItem.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$HomeToJson(Home instance) => <String, dynamic>{
  'billing': instance.billing,
  'branchId': instance.branchId,
  'branches': instance.branches,
  'day': instance.day,
  'failed': instance.failed,
  'generatedAt': instance.generatedAt.toIso8601String(),
  'main': instance.main,
  'mine': instance.mine,
  'planAnswers': instance.planAnswers,
  'queue': instance.queue,
  'received': instance.received,
  'second': instance.second,
  'setup': instance.setup,
  'timeZone': instance.timeZone,
  'waiting': instance.waiting,
};

const _$HomePartEnumMap = {
  HomePart.mine: 'mine',
  HomePart.queue: 'queue',
  HomePart.billing: 'billing',
  HomePart.waiting: 'waiting',
  HomePart.planAnswers: 'plan_answers',
  HomePart.branches: 'branches',
  HomePart.setup: 'setup',
};

const _$HomeMainEnumMap = {
  HomeMain.myQueue: 'my_queue',
  HomeMain.queue: 'queue',
  HomeMain.billing: 'billing',
};

const _$HomeSecondEnumMap = {
  HomeSecond.reports: 'reports',
  HomeSecond.papers: 'papers',
};
