// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug_source.dart';

part 'drug_ref.g.dart';

@JsonSerializable()
class DrugRef {
  const DrugRef({required this.id, required this.source});

  factory DrugRef.fromJson(Map<String, Object?> json) =>
      _$DrugRefFromJson(json);

  final String id;
  final DrugSource source;

  Map<String, Object?> toJson() => _$DrugRefToJson(this);
}
