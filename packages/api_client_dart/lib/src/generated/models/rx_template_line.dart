// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';
import 'drug.dart';

part 'rx_template_line.g.dart';

@JsonSerializable()
class RxTemplateLine {
  const RxTemplateLine({
    required this.dose,
    required this.drug,
    required this.note,
  });

  factory RxTemplateLine.fromJson(Map<String, Object?> json) =>
      _$RxTemplateLineFromJson(json);

  final Dose dose;
  final Drug drug;
  @JsonKey(includeIfNull: true)
  final String? note;

  Map<String, Object?> toJson() => _$RxTemplateLineToJson(this);
}
