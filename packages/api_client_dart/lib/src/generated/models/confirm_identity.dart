// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'confirm_identity.g.dart';

@JsonSerializable()
class ConfirmIdentity {
  const ConfirmIdentity({
    required this.birthYear,
    required this.commandId,
    required this.family,
    required this.father,
    required this.given,
    required this.idSeen,
  });

  factory ConfirmIdentity.fromJson(Map<String, Object?> json) =>
      _$ConfirmIdentityFromJson(json);

  final int birthYear;
  final String commandId;
  final String family;
  @JsonKey(includeIfNull: true)
  final String? father;
  final String given;
  final bool idSeen;

  Map<String, Object?> toJson() => _$ConfirmIdentityToJson(this);
}
