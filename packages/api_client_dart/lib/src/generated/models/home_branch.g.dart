// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_branch.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeBranch _$HomeBranchFromJson(Map<String, dynamic> json) => HomeBranch(
  billing: json['billing'] == null
      ? null
      : HomeBilling.fromJson(json['billing'] as Map<String, dynamic>),
  branchId: json['branchId'] as String,
  items: (json['items'] as num?)?.toInt(),
  name: json['name'] as String,
  queue: json['queue'] == null
      ? null
      : HomeBranchQueue.fromJson(json['queue'] as Map<String, dynamic>),
  working: json['working'] as bool,
);

Map<String, dynamic> _$HomeBranchToJson(HomeBranch instance) =>
    <String, dynamic>{
      'billing': instance.billing,
      'branchId': instance.branchId,
      'items': instance.items,
      'name': instance.name,
      'queue': instance.queue,
      'working': instance.working,
    };
