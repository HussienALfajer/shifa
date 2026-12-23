// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug.dart';

part 'drug_found.g.dart';

@JsonSerializable()
class DrugFound {
  const DrugFound({required this.drug, required this.favourite});

  factory DrugFound.fromJson(Map<String, Object?> json) =>
      _$DrugFoundFromJson(json);

  final Drug drug;
  final bool favourite;

  Map<String, Object?> toJson() => _$DrugFoundToJson(this);
}
