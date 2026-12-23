// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';
import 'drug.dart';
import 'rx_free_text.dart';
import 'rx_quantity.dart';

part 'rx_line_content.g.dart';

@JsonSerializable()
class RxLineContent {
  const RxLineContent({
    required this.dose,
    required this.drug,
    required this.freeText,
    required this.instruction,
    required this.note,
    required this.quantity,
  });

  factory RxLineContent.fromJson(Map<String, Object?> json) =>
      _$RxLineContentFromJson(json);

  @JsonKey(includeIfNull: true)
  final Dose? dose;
  @JsonKey(includeIfNull: true)
  final Drug? drug;
  @JsonKey(includeIfNull: true)
  final RxFreeText? freeText;
  final String instruction;
  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final RxQuantity? quantity;

  Map<String, Object?> toJson() => _$RxLineContentToJson(this);
}
