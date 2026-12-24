// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'public_page_figures.g.dart';

@JsonSerializable()
class PublicPageFigures {
  const PublicPageFigures({
    required this.booked,
    required this.cancelledByPatient,
    required this.since,
    required this.visits,
  });

  factory PublicPageFigures.fromJson(Map<String, Object?> json) =>
      _$PublicPageFiguresFromJson(json);

  final int booked;
  final int cancelledByPatient;
  @JsonKey(includeIfNull: true)
  final DateTime? since;
  final int visits;

  Map<String, Object?> toJson() => _$PublicPageFiguresToJson(this);
}
