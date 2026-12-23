// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'visit_service_choice.g.dart';

@JsonSerializable()
class VisitServiceChoice {
  const VisitServiceChoice({
    required this.code,
    required this.name,
    required this.serviceId,
    this.price,
  });

  factory VisitServiceChoice.fromJson(Map<String, Object?> json) =>
      _$VisitServiceChoiceFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? code;
  final String name;
  @JsonKey(includeIfNull: false)
  final Money? price;
  final String serviceId;

  Map<String, Object?> toJson() => _$VisitServiceChoiceToJson(this);
}
