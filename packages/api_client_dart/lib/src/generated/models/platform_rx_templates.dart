// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_list_state.dart';
import 'platform_rx_template.dart';

part 'platform_rx_templates.g.dart';

@JsonSerializable()
class PlatformRxTemplates {
  const PlatformRxTemplates({required this.items, required this.listState});

  factory PlatformRxTemplates.fromJson(Map<String, Object?> json) =>
      _$PlatformRxTemplatesFromJson(json);

  final List<PlatformRxTemplate> items;
  final PlatformListState listState;

  Map<String, Object?> toJson() => _$PlatformRxTemplatesToJson(this);
}
