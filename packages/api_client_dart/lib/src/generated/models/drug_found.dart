// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug.dart';
import 'found_safety.dart';

part 'drug_found.g.dart';

@JsonSerializable()
class DrugFound {
  const DrugFound({
    required this.drug,
    required this.favourite,
    required this.safety,
  });

  factory DrugFound.fromJson(Map<String, Object?> json) =>
      _$DrugFoundFromJson(json);

  final Drug drug;
  final bool favourite;
  @JsonKey(includeIfNull: true)
  final FoundSafety? safety;

  Map<String, Object?> toJson() => _$DrugFoundToJson(this);
}
