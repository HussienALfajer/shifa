// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'branch_service.dart';

part 'branch_service_list.g.dart';

@JsonSerializable()
class BranchServiceList {
  const BranchServiceList({required this.items});

  factory BranchServiceList.fromJson(Map<String, Object?> json) =>
      _$BranchServiceListFromJson(json);

  final List<BranchService> items;

  Map<String, Object?> toJson() => _$BranchServiceListToJson(this);
}
