// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'phone_claim_confirm.g.dart';

@JsonSerializable()
class PhoneClaimConfirm {
  const PhoneClaimConfirm({
    required this.commandId,
    required this.personPresent,
  });

  factory PhoneClaimConfirm.fromJson(Map<String, Object?> json) =>
      _$PhoneClaimConfirmFromJson(json);

  final String commandId;
  final bool personPresent;

  Map<String, Object?> toJson() => _$PhoneClaimConfirmToJson(this);
}
