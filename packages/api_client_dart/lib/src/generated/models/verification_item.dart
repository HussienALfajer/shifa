// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'verification_item_kind.dart';
import 'verification_item_state.dart';

part 'verification_item.g.dart';

@JsonSerializable()
class VerificationItem {
  const VerificationItem({
    required this.city,
    required this.clinic,
    required this.id,
    required this.kind,
    required this.name,
    required this.since,
    required this.state,
  });

  factory VerificationItem.fromJson(Map<String, Object?> json) =>
      _$VerificationItemFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? city;
  @JsonKey(includeIfNull: true)
  final String? clinic;
  final String id;
  final VerificationItemKind kind;
  final String name;
  final DateTime since;
  final VerificationItemState state;

  Map<String, Object?> toJson() => _$VerificationItemToJson(this);
}
