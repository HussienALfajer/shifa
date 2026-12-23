// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'visit_service_choice.dart';

part 'visit_service_choices.g.dart';

@JsonSerializable()
class VisitServiceChoices {
  const VisitServiceChoices({
    required this.frequentIds,
    required this.items,
    required this.typeServiceId,
  });

  factory VisitServiceChoices.fromJson(Map<String, Object?> json) =>
      _$VisitServiceChoicesFromJson(json);

  final List<String> frequentIds;
  final List<VisitServiceChoice> items;
  @JsonKey(includeIfNull: true)
  final String? typeServiceId;

  Map<String, Object?> toJson() => _$VisitServiceChoicesToJson(this);
}
