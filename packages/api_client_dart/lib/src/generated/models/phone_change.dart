// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'phone_proof_state.dart';

part 'phone_change.g.dart';

@JsonSerializable()
class PhoneChange {
  const PhoneChange({
    required this.expiresAt,
    required this.moved,
    required this.phoneMasked,
    required this.state,
  });

  factory PhoneChange.fromJson(Map<String, Object?> json) =>
      _$PhoneChangeFromJson(json);

  final DateTime expiresAt;
  final bool moved;
  @JsonKey(includeIfNull: true)
  final String? phoneMasked;
  final PhoneProofState state;

  Map<String, Object?> toJson() => _$PhoneChangeToJson(this);
}
