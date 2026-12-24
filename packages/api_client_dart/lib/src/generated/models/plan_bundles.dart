// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_bundle.dart';

part 'plan_bundles.g.dart';

@JsonSerializable()
class PlanBundles {
  const PlanBundles({required this.items, required this.limit});

  factory PlanBundles.fromJson(Map<String, Object?> json) =>
      _$PlanBundlesFromJson(json);

  final List<PlanBundle> items;
  final int limit;

  Map<String, Object?> toJson() => _$PlanBundlesToJson(this);
}
