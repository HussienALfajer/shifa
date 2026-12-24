// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'fee.dart';

part 'fee_choice.g.dart';

@JsonSerializable()
class FeeChoice {
  const FeeChoice({
    required this.fell,
    required this.serviceId,
    required this.shown,
  });

  factory FeeChoice.fromJson(Map<String, Object?> json) =>
      _$FeeChoiceFromJson(json);

  final bool fell;
  @JsonKey(includeIfNull: true)
  final String? serviceId;
  final Fee shown;

  Map<String, Object?> toJson() => _$FeeChoiceToJson(this);
}
