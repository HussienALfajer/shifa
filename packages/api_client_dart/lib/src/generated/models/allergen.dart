// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'allergen.g.dart';

@JsonSerializable()
class Allergen {
  const Allergen({
    required this.id,
    required this.nameAr,
    required this.nameEn,
  });

  factory Allergen.fromJson(Map<String, Object?> json) =>
      _$AllergenFromJson(json);

  final String id;
  final String nameAr;
  final String nameEn;

  Map<String, Object?> toJson() => _$AllergenToJson(this);
}
