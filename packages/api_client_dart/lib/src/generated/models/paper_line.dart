// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'paper_line.g.dart';

@JsonSerializable()
class PaperLine {
  const PaperLine({
    required this.directions,
    required this.form,
    required this.name,
    required this.quantity,
    required this.strength,
  });

  factory PaperLine.fromJson(Map<String, Object?> json) =>
      _$PaperLineFromJson(json);

  final String directions;
  @JsonKey(includeIfNull: true)
  final String? form;
  final String name;
  @JsonKey(includeIfNull: true)
  final int? quantity;
  @JsonKey(includeIfNull: true)
  final String? strength;

  Map<String, Object?> toJson() => _$PaperLineToJson(this);
}
