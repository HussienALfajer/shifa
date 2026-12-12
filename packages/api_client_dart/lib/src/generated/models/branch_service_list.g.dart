// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'branch_service_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BranchServiceList _$BranchServiceListFromJson(Map<String, dynamic> json) =>
    BranchServiceList(
      items: (json['items'] as List<dynamic>)
          .map((e) => BranchService.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$BranchServiceListToJson(BranchServiceList instance) =>
    <String, dynamic>{'items': instance.items};
