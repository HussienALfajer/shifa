// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_rx_template.dart';

part 'my_rx_templates.g.dart';

@JsonSerializable()
class MyRxTemplates {
  const MyRxTemplates({required this.items, required this.limit});

  factory MyRxTemplates.fromJson(Map<String, Object?> json) =>
      _$MyRxTemplatesFromJson(json);

  final List<MyRxTemplate> items;
  final int limit;

  Map<String, Object?> toJson() => _$MyRxTemplatesToJson(this);
}
