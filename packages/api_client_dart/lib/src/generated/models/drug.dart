// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'drug_form.dart';
import 'drug_route.dart';
import 'drug_source.dart';
import 'drug_state.dart';

part 'drug.g.dart';

@JsonSerializable()
class Drug {
  const Drug({
    required this.form,
    required this.group,
    required this.id,
    required this.nameAr,
    required this.nameLatin,
    required this.route,
    required this.source,
    required this.special,
    required this.state,
    required this.strength,
    required this.tradeNames,
  });

  factory Drug.fromJson(Map<String, Object?> json) => _$DrugFromJson(json);

  final DrugForm form;
  @JsonKey(includeIfNull: true)
  final String? group;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? nameAr;
  @JsonKey(includeIfNull: true)
  final String? nameLatin;
  final DrugRoute route;
  final DrugSource source;
  final bool special;
  final DrugState state;
  @JsonKey(includeIfNull: true)
  final String? strength;
  final List<String> tradeNames;

  Map<String, Object?> toJson() => _$DrugToJson(this);
}
