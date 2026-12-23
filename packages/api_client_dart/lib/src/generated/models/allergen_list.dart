// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergen.dart';
import 'diagnosis_list_visibility.dart';

part 'allergen_list.g.dart';

@JsonSerializable()
class AllergenList {
  const AllergenList({required this.items, required this.state});

  factory AllergenList.fromJson(Map<String, Object?> json) =>
      _$AllergenListFromJson(json);

  final List<Allergen> items;
  final DiagnosisListVisibility state;

  Map<String, Object?> toJson() => _$AllergenListToJson(this);
}
