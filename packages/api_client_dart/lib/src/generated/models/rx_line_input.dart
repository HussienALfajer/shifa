// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';
import 'drug_ref.dart';
import 'rx_free_text_input.dart';
import 'rx_quantity_input.dart';

part 'rx_line_input.g.dart';

@JsonSerializable()
class RxLineInput {
  const RxLineInput({
    required this.dose,
    required this.drug,
    required this.freeText,
    required this.id,
    required this.note,
    required this.quantity,
  });

  factory RxLineInput.fromJson(Map<String, Object?> json) =>
      _$RxLineInputFromJson(json);

  @JsonKey(includeIfNull: true)
  final Dose? dose;
  @JsonKey(includeIfNull: true)
  final DrugRef? drug;
  @JsonKey(includeIfNull: true)
  final RxFreeTextInput? freeText;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final RxQuantityInput? quantity;

  Map<String, Object?> toJson() => _$RxLineInputToJson(this);
}
