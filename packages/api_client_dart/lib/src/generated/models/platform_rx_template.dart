// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_template_line.dart';

part 'platform_rx_template.g.dart';

@JsonSerializable()
class PlatformRxTemplate {
  const PlatformRxTemplate({
    required this.id,
    required this.lines,
    required this.nameAr,
  });

  factory PlatformRxTemplate.fromJson(Map<String, Object?> json) =>
      _$PlatformRxTemplateFromJson(json);

  final String id;
  final List<RxTemplateLine> lines;
  final String nameAr;

  Map<String, Object?> toJson() => _$PlatformRxTemplateToJson(this);
}
