// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';
import 'drug.dart';
import 'line_safety.dart';
import 'rx_free_text.dart';
import 'rx_quantity.dart';

part 'bundle_preview_line.g.dart';

@JsonSerializable()
class BundlePreviewLine {
  const BundlePreviewLine({
    required this.already,
    required this.dose,
    required this.drug,
    required this.freeText,
    required this.id,
    required this.instruction,
    required this.note,
    required this.quantity,
    required this.safety,
  });

  factory BundlePreviewLine.fromJson(Map<String, Object?> json) =>
      _$BundlePreviewLineFromJson(json);

  final bool already;
  @JsonKey(includeIfNull: true)
  final Dose? dose;
  @JsonKey(includeIfNull: true)
  final Drug? drug;
  @JsonKey(includeIfNull: true)
  final RxFreeText? freeText;
  final String id;
  final String instruction;
  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final RxQuantity? quantity;
  final LineSafety safety;

  Map<String, Object?> toJson() => _$BundlePreviewLineToJson(this);
}
